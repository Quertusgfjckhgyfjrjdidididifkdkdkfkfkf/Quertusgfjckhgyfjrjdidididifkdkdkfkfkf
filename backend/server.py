from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List, Optional, Dict, Any
from datetime import datetime, date
from pymongo import MongoClient
import os
import uuid
from collections import defaultdict

app = FastAPI()

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Database connection
mongo_url = os.environ.get('MONGO_URL', 'mongodb://localhost:27017')
db_name = os.environ.get('DB_NAME', 'tatys_antojitos')
client = MongoClient(mongo_url)
db = client[db_name]

# Collections
products_collection = db.products
orders_collection = db.orders
daily_summary_collection = db.daily_summary

# Pydantic models
class Product(BaseModel):
    id: str
    name: str
    category: str  # 'food', 'drinks', 'snacks'
    base_price: float
    meat_options: List[str] = []
    sausage_options: List[str] = []
    description: str = ""

class OrderItem(BaseModel):
    product_id: str
    product_name: str
    quantity: int
    base_price: float
    selected_meat: str = ""
    selected_sausages: List[str] = []
    is_mixed_sausages: bool = False
    extra_meat: int = 0  # number of extra meat portions
    item_total: float

class Order(BaseModel):
    id: str
    date: str
    items: List[OrderItem]
    subtotal: float
    payment_method: str  # 'cash' or 'card'
    total: float
    timestamp: datetime

class DailySummary(BaseModel):
    date: str
    cash_total: float
    card_total: float
    total_sales: float
    orders_count: int
    items_sold: Dict[str, int]

class ProductUpdate(BaseModel):
    name: Optional[str] = None
    base_price: Optional[float] = None
    meat_options: Optional[List[str]] = None
    sausage_options: Optional[List[str]] = None
    description: Optional[str] = None

# Initialize default products
def initialize_products():
    if products_collection.count_documents({}) == 0:
        default_products = [
            # Food items
            {
                "id": str(uuid.uuid4()),
                "name": "Submarino",
                "category": "food",
                "base_price": 15.0,
                "meat_options": ["res", "adobado"],
                "sausage_options": ["salchicha", "chorizo", "longaniza", "pepperoni", "salami"],
                "description": "Submarino con tu proteína favorita"
            },
            {
                "id": str(uuid.uuid4()),
                "name": "Churrasco",
                "category": "food",
                "base_price": 15.0,
                "meat_options": ["res", "adobado"],
                "sausage_options": ["salchicha", "chorizo", "longaniza", "pepperoni", "salami"],
                "description": "Churrasco con tu proteína favorita"
            },
            {
                "id": str(uuid.uuid4()),
                "name": "Hamburguesa",
                "category": "food",
                "base_price": 15.0,
                "meat_options": ["res", "adobado"],
                "sausage_options": ["salchicha", "chorizo", "longaniza", "pepperoni", "salami"],
                "description": "Hamburguesa con tu proteína favorita"
            },
            # Drinks
            {
                "id": str(uuid.uuid4()),
                "name": "Jamaica",
                "category": "drinks",
                "base_price": 6.0,
                "protein_options": [],
                "description": "Refrescante agua de jamaica"
            },
            {
                "id": str(uuid.uuid4()),
                "name": "Cremita",
                "category": "drinks",
                "base_price": 6.0,
                "protein_options": [],
                "description": "Deliciosa cremita"
            },
            {
                "id": str(uuid.uuid4()),
                "name": "Horchata",
                "category": "drinks",
                "base_price": 6.0,
                "protein_options": [],
                "description": "Tradicional horchata"
            },
            # Snacks
            {
                "id": str(uuid.uuid4()),
                "name": "Nachos Preparados",
                "category": "snacks",
                "base_price": 10.0,
                "protein_options": [],
                "description": "Nachos con todos los ingredientes"
            }
        ]
        products_collection.insert_many(default_products)

initialize_products()

def calculate_item_price(base_price: float, selected_sausages: List[str], is_mixed_sausages: bool, extra_meat: int) -> float:
    """Calculate item price based on sausages and extras"""
    price = base_price
    
    if is_mixed_sausages and len(selected_sausages) > 1:
        # Mixed sausages (multiple embutidos) add 5Q
        price += 5.0
    
    # Extra meat portions add 10Q each
    price += extra_meat * 10.0
    
    return price

# API Routes
@app.get("/api/health")
async def health_check():
    return {"status": "healthy", "message": "Taty's Antojitos API is running"}

@app.get("/api/products")
async def get_products():
    products = list(products_collection.find({}, {"_id": 0}))
    return {"products": products}

@app.get("/api/products/{category}")
async def get_products_by_category(category: str):
    products = list(products_collection.find({"category": category}, {"_id": 0}))
    return {"products": products}

@app.post("/api/products")
async def create_product(product: Product):
    if products_collection.find_one({"id": product.id}):
        raise HTTPException(status_code=400, detail="Product already exists")
    
    products_collection.insert_one(product.dict())
    return {"message": "Product created successfully", "product": product}

@app.put("/api/products/{product_id}")
async def update_product(product_id: str, updates: ProductUpdate):
    product = products_collection.find_one({"id": product_id})
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    
    update_data = {k: v for k, v in updates.dict().items() if v is not None}
    if update_data:
        products_collection.update_one({"id": product_id}, {"$set": update_data})
    
    updated_product = products_collection.find_one({"id": product_id}, {"_id": 0})
    return {"message": "Product updated successfully", "product": updated_product}

@app.delete("/api/products/{product_id}")
async def delete_product(product_id: str):
    result = products_collection.delete_one({"id": product_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Product not found")
    
    return {"message": "Product deleted successfully"}

@app.post("/api/orders")
async def create_order(order_data: dict):
    try:
        # Calculate item totals
        for item in order_data["items"]:
            item["item_total"] = calculate_item_price(
                item["base_price"],
                item.get("selected_sausages", []),
                item.get("is_mixed_sausages", False),
                item.get("extra_meat", 0)
            ) * item["quantity"]
        
        # Calculate totals
        subtotal = sum(item["item_total"] for item in order_data["items"])
        
        order = {
            "id": str(uuid.uuid4()),
            "date": datetime.now().strftime("%Y-%m-%d"),
            "timestamp": datetime.now(),
            "items": order_data["items"],
            "subtotal": subtotal,
            "total": subtotal,
            "payment_method": order_data["payment_method"]
        }
        
        orders_collection.insert_one(order)
        
        # Update daily summary
        await update_daily_summary(order["date"], order["total"], order["payment_method"], order["items"])
        
        return {"message": "Order created successfully", "order_id": order["id"], "total": order["total"]}
    
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

async def update_daily_summary(date_str: str, amount: float, payment_method: str, items: List[dict]):
    """Update daily summary with new order data"""
    existing = daily_summary_collection.find_one({"date": date_str})
    
    if existing:
        # Update existing summary
        if payment_method == "cash":
            new_cash_total = existing["cash_total"] + amount
            new_card_total = existing["card_total"]
        else:
            new_cash_total = existing["cash_total"]
            new_card_total = existing["card_total"] + amount
        
        new_items_sold = existing["items_sold"].copy()
        for item in items:
            product_name = item["product_name"]
            quantity = item["quantity"]
            new_items_sold[product_name] = new_items_sold.get(product_name, 0) + quantity
        
        daily_summary_collection.update_one(
            {"date": date_str},
            {
                "$set": {
                    "cash_total": new_cash_total,
                    "card_total": new_card_total,
                    "total_sales": new_cash_total + new_card_total,
                    "orders_count": existing["orders_count"] + 1,
                    "items_sold": new_items_sold
                }
            }
        )
    else:
        # Create new summary
        items_sold = {}
        for item in items:
            product_name = item["product_name"]
            quantity = item["quantity"]
            items_sold[product_name] = items_sold.get(product_name, 0) + quantity
        
        cash_total = amount if payment_method == "cash" else 0
        card_total = amount if payment_method == "card" else 0
        
        summary = {
            "date": date_str,
            "cash_total": cash_total,
            "card_total": card_total,
            "total_sales": amount,
            "orders_count": 1,
            "items_sold": items_sold
        }
        daily_summary_collection.insert_one(summary)

@app.get("/api/orders")
async def get_orders(date: Optional[str] = None):
    query = {}
    if date:
        query["date"] = date
    
    orders = list(orders_collection.find(query, {"_id": 0}).sort("timestamp", -1))
    return {"orders": orders}

@app.get("/api/daily-summary/{date}")
async def get_daily_summary(date: str):
    summary = daily_summary_collection.find_one({"date": date}, {"_id": 0})
    if not summary:
        return {
            "date": date,
            "cash_total": 0,
            "card_total": 0,
            "total_sales": 0,
            "orders_count": 0,
            "items_sold": {}
        }
    return summary

@app.get("/api/monthly-summary/{year}/{month}")
async def get_monthly_summary(year: int, month: int):
    # Get all daily summaries for the month
    start_date = f"{year}-{month:02d}-01"
    if month == 12:
        end_date = f"{year + 1}-01-01"
    else:
        end_date = f"{year}-{month + 1:02d}-01"
    
    pipeline = [
        {"$match": {"date": {"$gte": start_date, "$lt": end_date}}},
        {"$group": {
            "_id": None,
            "total_cash": {"$sum": "$cash_total"},
            "total_card": {"$sum": "$card_total"},
            "total_sales": {"$sum": "$total_sales"},
            "total_orders": {"$sum": "$orders_count"},
            "daily_summaries": {"$push": "$$ROOT"}
        }}
    ]
    
    result = list(daily_summary_collection.aggregate(pipeline))
    
    if not result:
        return {
            "year": year,
            "month": month,
            "total_cash": 0,
            "total_card": 0,
            "total_sales": 0,
            "total_orders": 0,
            "daily_summaries": []
        }
    
    monthly_data = result[0]
    return {
        "year": year,
        "month": month,
        "total_cash": monthly_data["total_cash"],
        "total_card": monthly_data["total_card"],
        "total_sales": monthly_data["total_sales"],
        "total_orders": monthly_data["total_orders"],
        "daily_summaries": monthly_data["daily_summaries"]
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8001)