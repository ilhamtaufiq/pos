from fastapi import FastAPI, APIRouter, HTTPException, Depends, status, UploadFile, File
from fastapi.responses import FileResponse, StreamingResponse
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict
from typing import List, Optional, Dict, Any
import uuid
from datetime import datetime, timezone, timedelta
import qrcode
from io import BytesIO
import base64
from passlib.context import CryptContext
from jose import JWTError, jwt
from reportlab.lib.pagesizes import A4
from reportlab.pdfgen import canvas
from reportlab.lib.units import mm
from openpyxl import Workbook
from openpyxl.styles import Font, Alignment, PatternFill
from openpyxl.utils import get_column_letter
import tempfile


ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# JWT Configuration
SECRET_KEY = os.getenv("SECRET_KEY", "your-secret-key-change-in-production-123456")
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 1440  # 24 hours

# Password hashing
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

# Create the main app without a prefix
app = FastAPI(title="Aplikasi POS")

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# ============ MODELS ============

class User(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    username: str
    nama: str
    email: Optional[str] = None
    role: str  # Admin, Kasir, Manager, Warehouse Staff
    warehouse_id: Optional[str] = None
    status: str = "aktif"
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())

class UserCreate(BaseModel):
    username: str
    password: str
    nama: str
    email: Optional[str] = None
    role: str
    warehouse_id: Optional[str] = None

class UserLogin(BaseModel):
    username: str
    password: str

class Token(BaseModel):
    access_token: str
    token_type: str
    user: User

class Warehouse(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    kode: str
    nama: str
    alamat: str
    telepon: str
    status: str = "aktif"
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())

class Product(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    kode: str
    nama: str
    kategori: str
    harga_beli: float
    harga_jual: float
    qr_code: Optional[str] = None
    gambar: Optional[str] = None
    status: str = "aktif"
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())

class Stock(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    product_id: str
    warehouse_id: str
    quantity: int
    min_stock: int = 10
    updated_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())

class StockTransfer(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    dari_warehouse: str
    ke_warehouse: str
    product_id: str
    quantity: int
    status: str = "pending"  # pending, selesai, dibatalkan
    catatan: Optional[str] = None
    created_by: str
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())

class TransactionItem(BaseModel):
    product_id: str
    nama_product: str
    quantity: int
    harga: float
    subtotal: float

class Transaction(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    nomor_transaksi: str
    kasir_id: str
    kasir_nama: str
    warehouse_id: str
    items: List[TransactionItem]
    subtotal: float
    diskon: float = 0
    pajak: float = 0
    total: float
    metode_pembayaran: str  # Cash, Card, QRIS
    jumlah_bayar: float = 0
    kembalian: float = 0
    status: str = "selesai"
    qris_data: Optional[Dict[str, Any]] = None
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())

class CompanySettings(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = "company_settings"
    nama: str = "Toko Saya"
    alamat: str = ""
    telepon: str = ""
    email: str = ""
    logo: Optional[str] = None
    npwp: str = ""
    xendit_api_key: Optional[str] = None
    xendit_webhook_token: Optional[str] = None
    updated_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())

# ============ HELPER FUNCTIONS ============

def verify_password(plain_password, hashed_password):
    return pwd_context.verify(plain_password, hashed_password)

def get_password_hash(password):
    return pwd_context.hash(password)

def create_access_token(data: dict):
    to_encode = data.copy()
    expire = datetime.now(timezone.utc) + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)
    return encoded_jwt

async def get_current_user(token: str) -> User:
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        user_id: str = payload.get("sub")
        if user_id is None:
            raise HTTPException(status_code=401, detail="Token tidak valid")
    except JWTError:
        raise HTTPException(status_code=401, detail="Token tidak valid")
    
    user = await db.users.find_one({"id": user_id}, {"_id": 0})
    if user is None:
        raise HTTPException(status_code=401, detail="User tidak ditemukan")
    return User(**user)

def generate_qr_code(data: str) -> str:
    qr = qrcode.QRCode(version=1, box_size=10, border=5)
    qr.add_data(data)
    qr.make(fit=True)
    img = qr.make_image(fill_color="black", back_color="white")
    
    buffered = BytesIO()
    img.save(buffered, format="PNG")
    img_str = base64.b64encode(buffered.getvalue()).decode()
    return f"data:image/png;base64,{img_str}"

def generate_transaction_number() -> str:
    now = datetime.now()
    return f"TRX-{now.strftime('%Y%m%d%H%M%S')}-{str(uuid.uuid4())[:8].upper()}"

# ============ AUTHENTICATION ENDPOINTS ============

@api_router.post("/auth/login", response_model=Token)
async def login(credentials: UserLogin):
    user = await db.users.find_one({"username": credentials.username}, {"_id": 0})
    if not user:
        raise HTTPException(status_code=400, detail="Username atau password salah")
    
    if not verify_password(credentials.password, user["password"]):
        raise HTTPException(status_code=400, detail="Username atau password salah")
    
    access_token = create_access_token(data={"sub": user["id"]})
    user_obj = User(**user)
    
    return Token(access_token=access_token, token_type="bearer", user=user_obj)

@api_router.get("/auth/me", response_model=User)
async def get_me(token: str):
    return await get_current_user(token)

# ============ USER ENDPOINTS ============

@api_router.post("/users", response_model=User)
async def create_user(user_data: UserCreate, token: str):
    current_user = await get_current_user(token)
    if current_user.role != "Admin":
        raise HTTPException(status_code=403, detail="Akses ditolak")
    
    # Check if username exists
    existing = await db.users.find_one({"username": user_data.username})
    if existing:
        raise HTTPException(status_code=400, detail="Username sudah digunakan")
    
    user_dict = user_data.model_dump()
    user_dict["password"] = get_password_hash(user_data.password)
    user_obj = User(**{k: v for k, v in user_dict.items() if k != "password"})
    doc = user_obj.model_dump()
    doc["password"] = user_dict["password"]
    
    await db.users.insert_one(doc)
    return user_obj

@api_router.get("/users", response_model=List[User])
async def get_users(token: str):
    await get_current_user(token)
    users = await db.users.find({}, {"_id": 0, "password": 0}).to_list(1000)
    return [User(**u) for u in users]

@api_router.put("/users/{user_id}", response_model=User)
async def update_user(user_id: str, user_data: dict, token: str):
    current_user = await get_current_user(token)
    if current_user.role != "Admin":
        raise HTTPException(status_code=403, detail="Akses ditolak")
    
    if "password" in user_data and user_data["password"]:
        user_data["password"] = get_password_hash(user_data["password"])
    else:
        user_data.pop("password", None)
    
    await db.users.update_one({"id": user_id}, {"$set": user_data})
    user = await db.users.find_one({"id": user_id}, {"_id": 0, "password": 0})
    return User(**user)

@api_router.delete("/users/{user_id}")
async def delete_user(user_id: str, token: str):
    current_user = await get_current_user(token)
    if current_user.role != "Admin":
        raise HTTPException(status_code=403, detail="Akses ditolak")
    
    await db.users.delete_one({"id": user_id})
    return {"message": "User berhasil dihapus"}

# ============ WAREHOUSE ENDPOINTS ============

@api_router.post("/warehouses", response_model=Warehouse)
async def create_warehouse(warehouse_data: Warehouse, token: str):
    current_user = await get_current_user(token)
    if current_user.role not in ["Admin", "Manager"]:
        raise HTTPException(status_code=403, detail="Akses ditolak")
    
    doc = warehouse_data.model_dump()
    await db.warehouses.insert_one(doc)
    return warehouse_data

@api_router.get("/warehouses", response_model=List[Warehouse])
async def get_warehouses(token: str):
    await get_current_user(token)
    warehouses = await db.warehouses.find({}, {"_id": 0}).to_list(1000)
    return [Warehouse(**w) for w in warehouses]

@api_router.put("/warehouses/{warehouse_id}", response_model=Warehouse)
async def update_warehouse(warehouse_id: str, warehouse_data: dict, token: str):
    current_user = await get_current_user(token)
    if current_user.role not in ["Admin", "Manager"]:
        raise HTTPException(status_code=403, detail="Akses ditolak")
    
    await db.warehouses.update_one({"id": warehouse_id}, {"$set": warehouse_data})
    warehouse = await db.warehouses.find_one({"id": warehouse_id}, {"_id": 0})
    return Warehouse(**warehouse)

@api_router.delete("/warehouses/{warehouse_id}")
async def delete_warehouse(warehouse_id: str, token: str):
    current_user = await get_current_user(token)
    if current_user.role not in ["Admin", "Manager"]:
        raise HTTPException(status_code=403, detail="Akses ditolak")
    
    await db.warehouses.delete_one({"id": warehouse_id})
    return {"message": "Gudang berhasil dihapus"}

# ============ PRODUCT ENDPOINTS ============

@api_router.post("/products", response_model=Product)
async def create_product(product_data: Product, token: str):
    current_user = await get_current_user(token)
    if current_user.role not in ["Admin", "Manager"]:
        raise HTTPException(status_code=403, detail="Akses ditolak")
    
    # Generate QR code
    product_data.qr_code = generate_qr_code(product_data.kode)
    
    doc = product_data.model_dump()
    await db.products.insert_one(doc)
    return product_data

@api_router.get("/products", response_model=List[Product])
async def get_products(token: str):
    await get_current_user(token)
    products = await db.products.find({}, {"_id": 0}).to_list(1000)
    return [Product(**p) for p in products]

@api_router.get("/products/{product_id}", response_model=Product)
async def get_product(product_id: str, token: str):
    await get_current_user(token)
    product = await db.products.find_one({"id": product_id}, {"_id": 0})
    if not product:
        raise HTTPException(status_code=404, detail="Produk tidak ditemukan")
    return Product(**product)

@api_router.put("/products/{product_id}", response_model=Product)
async def update_product(product_id: str, product_data: dict, token: str):
    current_user = await get_current_user(token)
    if current_user.role not in ["Admin", "Manager"]:
        raise HTTPException(status_code=403, detail="Akses ditolak")
    
    # Regenerate QR if kode changed
    if "kode" in product_data:
        product_data["qr_code"] = generate_qr_code(product_data["kode"])
    
    await db.products.update_one({"id": product_id}, {"$set": product_data})
    product = await db.products.find_one({"id": product_id}, {"_id": 0})
    return Product(**product)

@api_router.delete("/products/{product_id}")
async def delete_product(product_id: str, token: str):
    current_user = await get_current_user(token)
    if current_user.role not in ["Admin", "Manager"]:
        raise HTTPException(status_code=403, detail="Akses ditolak")
    
    await db.products.delete_one({"id": product_id})
    return {"message": "Produk berhasil dihapus"}

# ============ STOCK ENDPOINTS ============

@api_router.get("/stock")
async def get_stock(warehouse_id: Optional[str] = None, token: str = None):
    await get_current_user(token)
    query = {}
    if warehouse_id:
        query["warehouse_id"] = warehouse_id
    
    stocks = await db.stock.find(query, {"_id": 0}).to_list(1000)
    
    # Populate product and warehouse data
    for stock in stocks:
        product = await db.products.find_one({"id": stock["product_id"]}, {"_id": 0})
        warehouse = await db.warehouses.find_one({"id": stock["warehouse_id"]}, {"_id": 0})
        stock["product"] = product
        stock["warehouse"] = warehouse
        stock["is_low_stock"] = stock["quantity"] <= stock.get("min_stock", 10)
    
    return stocks

@api_router.post("/stock")
async def update_stock(stock_data: Stock, token: str):
    current_user = await get_current_user(token)
    if current_user.role not in ["Admin", "Manager", "Warehouse Staff"]:
        raise HTTPException(status_code=403, detail="Akses ditolak")
    
    existing = await db.stock.find_one({
        "product_id": stock_data.product_id,
        "warehouse_id": stock_data.warehouse_id
    })
    
    if existing:
        await db.stock.update_one(
            {"id": existing["id"]},
            {"$set": {"quantity": stock_data.quantity, "min_stock": stock_data.min_stock, "updated_at": stock_data.updated_at}}
        )
        return {"message": "Stok berhasil diupdate"}
    else:
        doc = stock_data.model_dump()
        await db.stock.insert_one(doc)
        return {"message": "Stok berhasil ditambahkan"}

@api_router.get("/stock/alerts")
async def get_stock_alerts(token: str):
    await get_current_user(token)
    stocks = await db.stock.find({}, {"_id": 0}).to_list(1000)
    
    alerts = []
    for stock in stocks:
        if stock["quantity"] <= stock.get("min_stock", 10):
            product = await db.products.find_one({"id": stock["product_id"]}, {"_id": 0})
            warehouse = await db.warehouses.find_one({"id": stock["warehouse_id"]}, {"_id": 0})
            alerts.append({
                **stock,
                "product": product,
                "warehouse": warehouse
            })
    
    return alerts

# ============ STOCK TRANSFER ENDPOINTS ============

@api_router.post("/stock-transfers", response_model=StockTransfer)
async def create_stock_transfer(transfer_data: StockTransfer, token: str):
    current_user = await get_current_user(token)
    if current_user.role not in ["Admin", "Manager", "Warehouse Staff"]:
        raise HTTPException(status_code=403, detail="Akses ditolak")
    
    transfer_data.created_by = current_user.id
    doc = transfer_data.model_dump()
    await db.stock_transfers.insert_one(doc)
    
    return transfer_data

@api_router.get("/stock-transfers")
async def get_stock_transfers(token: str):
    await get_current_user(token)
    transfers = await db.stock_transfers.find({}, {"_id": 0}).to_list(1000)
    
    # Populate data
    for transfer in transfers:
        product = await db.products.find_one({"id": transfer["product_id"]}, {"_id": 0})
        dari_warehouse = await db.warehouses.find_one({"id": transfer["dari_warehouse"]}, {"_id": 0})
        ke_warehouse = await db.warehouses.find_one({"id": transfer["ke_warehouse"]}, {"_id": 0})
        transfer["product"] = product
        transfer["dari_warehouse_data"] = dari_warehouse
        transfer["ke_warehouse_data"] = ke_warehouse
    
    return transfers

@api_router.put("/stock-transfers/{transfer_id}/approve")
async def approve_stock_transfer(transfer_id: str, token: str):
    current_user = await get_current_user(token)
    if current_user.role not in ["Admin", "Manager"]:
        raise HTTPException(status_code=403, detail="Akses ditolak")
    
    transfer = await db.stock_transfers.find_one({"id": transfer_id})
    if not transfer:
        raise HTTPException(status_code=404, detail="Transfer tidak ditemukan")
    
    # Update source warehouse stock
    source_stock = await db.stock.find_one({
        "product_id": transfer["product_id"],
        "warehouse_id": transfer["dari_warehouse"]
    })
    
    if not source_stock or source_stock["quantity"] < transfer["quantity"]:
        raise HTTPException(status_code=400, detail="Stok tidak mencukupi")
    
    await db.stock.update_one(
        {"id": source_stock["id"]},
        {"$set": {"quantity": source_stock["quantity"] - transfer["quantity"]}}
    )
    
    # Update destination warehouse stock
    dest_stock = await db.stock.find_one({
        "product_id": transfer["product_id"],
        "warehouse_id": transfer["ke_warehouse"]
    })
    
    if dest_stock:
        await db.stock.update_one(
            {"id": dest_stock["id"]},
            {"$set": {"quantity": dest_stock["quantity"] + transfer["quantity"]}}
        )
    else:
        new_stock = Stock(
            product_id=transfer["product_id"],
            warehouse_id=transfer["ke_warehouse"],
            quantity=transfer["quantity"],
            min_stock=10
        )
        await db.stock.insert_one(new_stock.model_dump())
    
    # Update transfer status
    await db.stock_transfers.update_one(
        {"id": transfer_id},
        {"$set": {"status": "selesai"}}
    )
    
    return {"message": "Transfer berhasil disetujui"}

# ============ TRANSACTION ENDPOINTS ============

@api_router.post("/transactions", response_model=Transaction)
async def create_transaction(transaction_data: Transaction, token: str):
    current_user = await get_current_user(token)
    if current_user.role not in ["Admin", "Kasir"]:
        raise HTTPException(status_code=403, detail="Akses ditolak")
    
    transaction_data.kasir_id = current_user.id
    transaction_data.kasir_nama = current_user.nama
    transaction_data.nomor_transaksi = generate_transaction_number()
    
    # Update stock
    for item in transaction_data.items:
        stock = await db.stock.find_one({
            "product_id": item.product_id,
            "warehouse_id": transaction_data.warehouse_id
        })
        
        if not stock or stock["quantity"] < item.quantity:
            raise HTTPException(status_code=400, detail=f"Stok {item.nama_product} tidak mencukupi")
        
        await db.stock.update_one(
            {"id": stock["id"]},
            {"$set": {"quantity": stock["quantity"] - item.quantity}}
        )
    
    doc = transaction_data.model_dump()
    await db.transactions.insert_one(doc)
    
    return transaction_data

@api_router.get("/transactions")
async def get_transactions(warehouse_id: Optional[str] = None, start_date: Optional[str] = None, end_date: Optional[str] = None, token: str = None):
    await get_current_user(token)
    query = {}
    
    if warehouse_id:
        query["warehouse_id"] = warehouse_id
    
    if start_date and end_date:
        query["created_at"] = {"$gte": start_date, "$lte": end_date}
    
    transactions = await db.transactions.find(query, {"_id": 0}).sort("created_at", -1).to_list(1000)
    return transactions

@api_router.get("/transactions/{transaction_id}")
async def get_transaction(transaction_id: str, token: str):
    await get_current_user(token)
    transaction = await db.transactions.find_one({"id": transaction_id}, {"_id": 0})
    if not transaction:
        raise HTTPException(status_code=404, detail="Transaksi tidak ditemukan")
    return transaction

# ============ REPORTS ENDPOINTS ============

@api_router.get("/reports/daily")
async def get_daily_report(date: str, warehouse_id: Optional[str] = None, token: str = None):
    await get_current_user(token)
    
    start_date = f"{date}T00:00:00"
    end_date = f"{date}T23:59:59"
    
    query = {"created_at": {"$gte": start_date, "$lte": end_date}}
    if warehouse_id:
        query["warehouse_id"] = warehouse_id
    
    transactions = await db.transactions.find(query, {"_id": 0}).to_list(1000)
    
    total_transaksi = len(transactions)
    total_pendapatan = sum(t["total"] for t in transactions)
    total_diskon = sum(t.get("diskon", 0) for t in transactions)
    
    metode_pembayaran = {}
    for t in transactions:
        metode = t["metode_pembayaran"]
        metode_pembayaran[metode] = metode_pembayaran.get(metode, 0) + 1
    
    return {
        "tanggal": date,
        "total_transaksi": total_transaksi,
        "total_pendapatan": total_pendapatan,
        "total_diskon": total_diskon,
        "metode_pembayaran": metode_pembayaran,
        "transactions": transactions
    }

@api_router.get("/reports/monthly")
async def get_monthly_report(year: int, month: int, warehouse_id: Optional[str] = None, token: str = None):
    await get_current_user(token)
    
    start_date = f"{year}-{month:02d}-01T00:00:00"
    if month == 12:
        end_date = f"{year + 1}-01-01T00:00:00"
    else:
        end_date = f"{year}-{month + 1:02d}-01T00:00:00"
    
    query = {"created_at": {"$gte": start_date, "$lt": end_date}}
    if warehouse_id:
        query["warehouse_id"] = warehouse_id
    
    transactions = await db.transactions.find(query, {"_id": 0}).to_list(1000)
    
    total_transaksi = len(transactions)
    total_pendapatan = sum(t["total"] for t in transactions)
    total_diskon = sum(t.get("diskon", 0) for t in transactions)
    
    # Group by day
    daily_data = {}
    for t in transactions:
        day = t["created_at"][:10]
        if day not in daily_data:
            daily_data[day] = {"transaksi": 0, "pendapatan": 0}
        daily_data[day]["transaksi"] += 1
        daily_data[day]["pendapatan"] += t["total"]
    
    return {
        "tahun": year,
        "bulan": month,
        "total_transaksi": total_transaksi,
        "total_pendapatan": total_pendapatan,
        "total_diskon": total_diskon,
        "daily_data": daily_data
    }

@api_router.get("/reports/best-selling")
async def get_best_selling(start_date: str, end_date: str, warehouse_id: Optional[str] = None, token: str = None):
    await get_current_user(token)
    
    query = {"created_at": {"$gte": start_date, "$lte": end_date}}
    if warehouse_id:
        query["warehouse_id"] = warehouse_id
    
    transactions = await db.transactions.find(query, {"_id": 0}).to_list(1000)
    
    product_sales = {}
    for t in transactions:
        for item in t["items"]:
            pid = item["product_id"]
            if pid not in product_sales:
                product_sales[pid] = {
                    "product_id": pid,
                    "nama_product": item["nama_product"],
                    "quantity": 0,
                    "total_pendapatan": 0
                }
            product_sales[pid]["quantity"] += item["quantity"]
            product_sales[pid]["total_pendapatan"] += item["subtotal"]
    
    best_selling = sorted(product_sales.values(), key=lambda x: x["quantity"], reverse=True)
    
    return best_selling

@api_router.get("/reports/profit-loss")
async def get_profit_loss(start_date: str, end_date: str, warehouse_id: Optional[str] = None, token: str = None):
    await get_current_user(token)
    
    query = {"created_at": {"$gte": start_date, "$lte": end_date}}
    if warehouse_id:
        query["warehouse_id"] = warehouse_id
    
    transactions = await db.transactions.find(query, {"_id": 0}).to_list(1000)
    
    total_pendapatan = sum(t["total"] for t in transactions)
    total_diskon = sum(t.get("diskon", 0) for t in transactions)
    
    # Calculate cost
    total_hpp = 0
    for t in transactions:
        for item in t["items"]:
            product = await db.products.find_one({"id": item["product_id"]})
            if product:
                total_hpp += product["harga_beli"] * item["quantity"]
    
    laba_kotor = total_pendapatan - total_hpp
    laba_bersih = laba_kotor - total_diskon
    
    return {
        "periode": {"start": start_date, "end": end_date},
        "total_pendapatan": total_pendapatan,
        "total_hpp": total_hpp,
        "laba_kotor": laba_kotor,
        "total_diskon": total_diskon,
        "laba_bersih": laba_bersih,
        "margin": (laba_bersih / total_pendapatan * 100) if total_pendapatan > 0 else 0
    }

# ============ EXPORT ENDPOINTS ============

@api_router.get("/reports/export/pdf")
async def export_report_pdf(report_type: str, start_date: str, end_date: str, warehouse_id: Optional[str] = None, token: str = None):
    await get_current_user(token)
    
    # Create PDF
    buffer = BytesIO()
    c = canvas.Canvas(buffer, pagesize=A4)
    width, height = A4
    
    # Company header
    settings = await db.company_settings.find_one({"id": "company_settings"})
    if settings:
        c.setFont("Helvetica-Bold", 16)
        c.drawString(50, height - 50, settings.get("nama", "Toko Saya"))
        c.setFont("Helvetica", 10)
        c.drawString(50, height - 70, settings.get("alamat", ""))
    
    # Report title
    c.setFont("Helvetica-Bold", 14)
    c.drawString(50, height - 110, f"Laporan {report_type.title()}")
    c.setFont("Helvetica", 10)
    c.drawString(50, height - 130, f"Periode: {start_date} s/d {end_date}")
    
    # Get data based on report type
    y_position = height - 170
    
    if report_type == "profit-loss":
        data = await get_profit_loss(start_date, end_date, warehouse_id, token)
        
        c.drawString(50, y_position, f"Total Pendapatan: Rp {data['total_pendapatan']:,.2f}")
        y_position -= 20
        c.drawString(50, y_position, f"Total HPP: Rp {data['total_hpp']:,.2f}")
        y_position -= 20
        c.drawString(50, y_position, f"Laba Kotor: Rp {data['laba_kotor']:,.2f}")
        y_position -= 20
        c.drawString(50, y_position, f"Total Diskon: Rp {data['total_diskon']:,.2f}")
        y_position -= 20
        c.drawString(50, y_position, f"Laba Bersih: Rp {data['laba_bersih']:,.2f}")
        y_position -= 20
        c.drawString(50, y_position, f"Margin: {data['margin']:.2f}%")
    
    c.save()
    buffer.seek(0)
    
    return StreamingResponse(buffer, media_type="application/pdf", headers={
        "Content-Disposition": f"attachment; filename=laporan_{report_type}_{start_date}_{end_date}.pdf"
    })

@api_router.get("/reports/export/excel")
async def export_report_excel(report_type: str, start_date: str, end_date: str, warehouse_id: Optional[str] = None, token: str = None):
    await get_current_user(token)
    
    wb = Workbook()
    ws = wb.active
    ws.title = "Laporan"
    
    # Header styling
    header_fill = PatternFill(start_color="366092", end_color="366092", fill_type="solid")
    header_font = Font(bold=True, color="FFFFFF")
    
    if report_type == "profit-loss":
        data = await get_profit_loss(start_date, end_date, warehouse_id, token)
        
        ws['A1'] = "Laporan Laba Rugi"
        ws['A1'].font = Font(bold=True, size=14)
        
        ws['A3'] = "Periode"
        ws['B3'] = f"{start_date} s/d {end_date}"
        
        ws['A5'] = "Total Pendapatan"
        ws['B5'] = data['total_pendapatan']
        ws['A6'] = "Total HPP"
        ws['B6'] = data['total_hpp']
        ws['A7'] = "Laba Kotor"
        ws['B7'] = data['laba_kotor']
        ws['A8'] = "Total Diskon"
        ws['B8'] = data['total_diskon']
        ws['A9'] = "Laba Bersih"
        ws['B9'] = data['laba_bersih']
        ws['A10'] = "Margin (%)"
        ws['B10'] = data['margin']
    
    elif report_type == "best-selling":
        best_selling = await get_best_selling(start_date, end_date, warehouse_id, token)
        
        ws['A1'] = "Laporan Produk Terlaris"
        ws['A1'].font = Font(bold=True, size=14)
        
        # Headers
        headers = ["No", "Nama Produk", "Jumlah Terjual", "Total Pendapatan"]
        for col, header in enumerate(headers, start=1):
            cell = ws.cell(row=3, column=col)
            cell.value = header
            cell.fill = header_fill
            cell.font = header_font
        
        # Data
        for idx, item in enumerate(best_selling[:20], start=1):
            ws.cell(row=idx+3, column=1, value=idx)
            ws.cell(row=idx+3, column=2, value=item["nama_product"])
            ws.cell(row=idx+3, column=3, value=item["quantity"])
            ws.cell(row=idx+3, column=4, value=item["total_pendapatan"])
    
    # Save to buffer
    buffer = BytesIO()
    wb.save(buffer)
    buffer.seek(0)
    
    return StreamingResponse(buffer, media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", headers={
        "Content-Disposition": f"attachment; filename=laporan_{report_type}_{start_date}_{end_date}.xlsx"
    })

# ============ SURAT JALAN ============

@api_router.get("/surat-jalan/{transaction_id}/pdf")
async def generate_surat_jalan(transaction_id: str, token: str):
    await get_current_user(token)
    
    transaction = await db.transactions.find_one({"id": transaction_id})
    if not transaction:
        raise HTTPException(status_code=404, detail="Transaksi tidak ditemukan")
    
    warehouse = await db.warehouses.find_one({"id": transaction["warehouse_id"]})
    settings = await db.company_settings.find_one({"id": "company_settings"})
    
    buffer = BytesIO()
    c = canvas.Canvas(buffer, pagesize=A4)
    width, height = A4
    
    # Header
    c.setFont("Helvetica-Bold", 16)
    c.drawString(50, height - 50, settings.get("nama", "Toko Saya") if settings else "Toko Saya")
    c.setFont("Helvetica", 10)
    if settings:
        c.drawString(50, height - 70, settings.get("alamat", ""))
    
    # Title
    c.setFont("Helvetica-Bold", 14)
    c.drawString(50, height - 110, "SURAT JALAN")
    
    # Transaction info
    c.setFont("Helvetica", 10)
    c.drawString(50, height - 140, f"No. Transaksi: {transaction['nomor_transaksi']}")
    c.drawString(50, height - 160, f"Tanggal: {transaction['created_at'][:10]}")
    c.drawString(50, height - 180, f"Gudang: {warehouse['nama'] if warehouse else '-'}")
    
    # Items table header
    y_pos = height - 220
    c.setFont("Helvetica-Bold", 10)
    c.drawString(50, y_pos, "No")
    c.drawString(100, y_pos, "Nama Produk")
    c.drawString(350, y_pos, "Jumlah")
    
    # Items
    c.setFont("Helvetica", 10)
    y_pos -= 20
    for idx, item in enumerate(transaction["items"], start=1):
        c.drawString(50, y_pos, str(idx))
        c.drawString(100, y_pos, item["nama_product"])
        c.drawString(350, y_pos, str(item["quantity"]))
        y_pos -= 20
    
    # Signature section
    y_pos -= 40
    c.drawString(50, y_pos, "Pengirim,")
    c.drawString(350, y_pos, "Penerima,")
    
    y_pos -= 60
    c.drawString(50, y_pos, "(_____________)")
    c.drawString(350, y_pos, "(_____________)")
    
    c.save()
    buffer.seek(0)
    
    return StreamingResponse(buffer, media_type="application/pdf", headers={
        "Content-Disposition": f"attachment; filename=surat_jalan_{transaction['nomor_transaksi']}.pdf"
    })

# ============ COMPANY SETTINGS ============

@api_router.get("/settings", response_model=CompanySettings)
async def get_settings(token: str):
    await get_current_user(token)
    settings = await db.company_settings.find_one({"id": "company_settings"}, {"_id": 0})
    if not settings:
        # Create default settings
        default_settings = CompanySettings()
        await db.company_settings.insert_one(default_settings.model_dump())
        return default_settings
    return CompanySettings(**settings)

@api_router.put("/settings", response_model=CompanySettings)
async def update_settings(settings_data: dict, token: str):
    current_user = await get_current_user(token)
    if current_user.role != "Admin":
        raise HTTPException(status_code=403, detail="Akses ditolak")
    
    settings_data["updated_at"] = datetime.now(timezone.utc).isoformat()
    
    await db.company_settings.update_one(
        {"id": "company_settings"},
        {"$set": settings_data},
        upsert=True
    )
    
    settings = await db.company_settings.find_one({"id": "company_settings"}, {"_id": 0})
    return CompanySettings(**settings)

# ============ INITIALIZE DATA ============

@api_router.post("/init")
async def initialize_data():
    # Check if admin exists
    admin = await db.users.find_one({"username": "admin"})
    if not admin:
        admin_user = User(
            username="admin",
            nama="Administrator",
            email="admin@example.com",
            role="Admin",
            status="aktif"
        )
        admin_doc = admin_user.model_dump()
        admin_doc["password"] = get_password_hash("admin123")
        await db.users.insert_one(admin_doc)
    
    # Create default warehouse
    warehouse = await db.warehouses.find_one({"kode": "GD001"})
    if not warehouse:
        default_warehouse = Warehouse(
            kode="GD001",
            nama="Gudang Utama",
            alamat="Jl. Contoh No. 123",
            telepon="08123456789",
            status="aktif"
        )
        await db.warehouses.insert_one(default_warehouse.model_dump())
    
    return {"message": "Data berhasil diinisialisasi. Username: admin, Password: admin123"}

# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()