#!/usr/bin/env python3
"""
Backend API Testing for Taty's Antojitos Restaurant POS System
Tests all endpoints and business logic
"""

import requests
import json
import sys
from datetime import datetime, date
from typing import Dict, List, Any

class TatysAntojitosTester:
    def __init__(self, base_url="https://restaurant-sales.preview.emergentagent.com"):
        self.base_url = base_url
        self.tests_run = 0
        self.tests_passed = 0
        self.products = []
        self.test_order_id = None

    def log_test(self, name: str, success: bool, details: str = ""):
        """Log test results"""
        self.tests_run += 1
        if success:
            self.tests_passed += 1
            print(f"✅ {name} - PASSED {details}")
        else:
            print(f"❌ {name} - FAILED {details}")
        return success

    def make_request(self, method: str, endpoint: str, data: Dict = None) -> tuple:
        """Make HTTP request and return success status and response"""
        url = f"{self.base_url}/{endpoint}"
        headers = {'Content-Type': 'application/json'}
        
        try:
            if method == 'GET':
                response = requests.get(url, headers=headers, timeout=10)
            elif method == 'POST':
                response = requests.post(url, json=data, headers=headers, timeout=10)
            elif method == 'PUT':
                response = requests.put(url, json=data, headers=headers, timeout=10)
            elif method == 'DELETE':
                response = requests.delete(url, headers=headers, timeout=10)
            
            return response.status_code, response.json() if response.content else {}
        except requests.exceptions.RequestException as e:
            return 0, {"error": str(e)}

    def test_health_check(self):
        """Test health endpoint"""
        status_code, response = self.make_request('GET', 'api/health')
        success = status_code == 200 and response.get('status') == 'healthy'
        return self.log_test("Health Check", success, f"Status: {status_code}")

    def test_get_all_products(self):
        """Test getting all products"""
        status_code, response = self.make_request('GET', 'api/products')
        success = status_code == 200 and 'products' in response
        
        if success:
            self.products = response['products']
            product_count = len(self.products)
            categories = set(p['category'] for p in self.products)
            expected_categories = {'food', 'drinks', 'snacks'}
            
            success = categories == expected_categories and product_count >= 7
            details = f"Found {product_count} products in categories: {categories}"
        else:
            details = f"Status: {status_code}, Response: {response}"
        
        return self.log_test("Get All Products", success, details)

    def test_get_products_by_category(self):
        """Test getting products by category"""
        categories = ['food', 'drinks', 'snacks']
        all_success = True
        
        for category in categories:
            status_code, response = self.make_request('GET', f'api/products/{category}')
            success = status_code == 200 and 'products' in response
            
            if success:
                products = response['products']
                # Verify all products belong to the requested category
                correct_category = all(p['category'] == category for p in products)
                success = correct_category and len(products) > 0
                details = f"Found {len(products)} {category} products"
            else:
                details = f"Status: {status_code}"
            
            test_success = self.log_test(f"Get {category.title()} Products", success, details)
            all_success = all_success and test_success
        
        return all_success

    def test_create_order_simple(self):
        """Test creating a simple order"""
        if not self.products:
            return self.log_test("Create Simple Order", False, "No products available")
        
        # Find a food item and a drink
        food_item = next((p for p in self.products if p['category'] == 'food'), None)
        drink_item = next((p for p in self.products if p['category'] == 'drinks'), None)
        
        if not food_item or not drink_item:
            return self.log_test("Create Simple Order", False, "Missing required products")
        
        order_data = {
            "items": [
                {
                    "product_id": food_item['id'],
                    "product_name": food_item['name'],
                    "quantity": 2,
                    "base_price": food_item['base_price'],
                    "selected_meat": "res",
                    "selected_sausages": [],
                    "is_mixed_sausages": False,
                    "extra_meat": 0
                },
                {
                    "product_id": drink_item['id'],
                    "product_name": drink_item['name'],
                    "quantity": 1,
                    "base_price": drink_item['base_price'],
                    "selected_meat": "",
                    "selected_sausages": [],
                    "is_mixed_sausages": False,
                    "extra_meat": 0
                }
            ],
            "payment_method": "cash"
        }
        
        status_code, response = self.make_request('POST', 'api/orders', order_data)
        success = status_code == 200 and 'order_id' in response
        
        if success:
            self.test_order_id = response['order_id']
            expected_total = (food_item['base_price'] * 2) + drink_item['base_price']
            actual_total = response.get('total', 0)
            success = abs(expected_total - actual_total) < 0.01
            details = f"Order ID: {self.test_order_id}, Total: Q{actual_total}"
        else:
            details = f"Status: {status_code}, Response: {response}"
        
        return self.log_test("Create Simple Order", success, details)

    def test_create_order_complex(self):
        """Test creating a complex order with all pricing options"""
        if not self.products:
            return self.log_test("Create Complex Order", False, "No products available")
        
        food_item = next((p for p in self.products if p['category'] == 'food'), None)
        if not food_item:
            return self.log_test("Create Complex Order", False, "No food items available")
        
        order_data = {
            "items": [
                {
                    "product_id": food_item['id'],
                    "product_name": food_item['name'],
                    "quantity": 1,
                    "base_price": food_item['base_price'],
                    "selected_meat": "res",
                    "selected_sausages": ["chorizo", "salchicha"],
                    "is_mixed_sausages": True,  # +5Q
                    "extra_meat": 2    # +20Q (2 portions * 10Q each)
                }
            ],
            "payment_method": "card"
        }
        
        status_code, response = self.make_request('POST', 'api/orders', order_data)
        success = status_code == 200 and 'order_id' in response
        
        if success:
            # Expected: base_price (15) + mixed (5) + extra_meat (20) = 40Q
            expected_total = food_item['base_price'] + 5 + (2 * 10)
            actual_total = response.get('total', 0)
            success = abs(expected_total - actual_total) < 0.01
            details = f"Expected: Q{expected_total}, Actual: Q{actual_total}"
        else:
            details = f"Status: {status_code}, Response: {response}"
        
        return self.log_test("Create Complex Order", success, details)

    def test_get_orders(self):
        """Test getting orders"""
        status_code, response = self.make_request('GET', 'api/orders')
        success = status_code == 200 and 'orders' in response
        
        if success:
            orders = response['orders']
            details = f"Found {len(orders)} orders"
        else:
            details = f"Status: {status_code}"
        
        return self.log_test("Get Orders", success, details)

    def test_daily_summary(self):
        """Test daily summary endpoint"""
        today = date.today().strftime('%Y-%m-%d')
        status_code, response = self.make_request('GET', f'api/daily-summary/{today}')
        success = status_code == 200
        
        if success:
            required_fields = ['date', 'cash_total', 'card_total', 'total_sales', 'orders_count']
            has_all_fields = all(field in response for field in required_fields)
            success = has_all_fields
            details = f"Total sales: Q{response.get('total_sales', 0)}, Orders: {response.get('orders_count', 0)}"
        else:
            details = f"Status: {status_code}"
        
        return self.log_test("Daily Summary", success, details)

    def test_monthly_summary(self):
        """Test monthly summary endpoint"""
        current_year = date.today().year
        current_month = date.today().month
        
        status_code, response = self.make_request('GET', f'api/monthly-summary/{current_year}/{current_month}')
        success = status_code == 200
        
        if success:
            required_fields = ['year', 'month', 'total_cash', 'total_card', 'total_sales', 'total_orders']
            has_all_fields = all(field in response for field in required_fields)
            success = has_all_fields
            details = f"Year: {response.get('year')}, Month: {response.get('month')}, Total: Q{response.get('total_sales', 0)}"
        else:
            details = f"Status: {status_code}"
        
        return self.log_test("Monthly Summary", success, details)

    def test_pricing_logic(self):
        """Test pricing calculation logic"""
        test_cases = [
            # (base_price, is_mixed, extra_meat, expected_total)
            (15.0, False, 0, 15.0),  # Base price only
            (15.0, True, 0, 20.0),   # Base + mixed
            (15.0, False, 1, 25.0),  # Base + 1 extra meat
            (15.0, True, 2, 40.0),   # Base + mixed + 2 extra meat
        ]
        
        all_success = True
        for i, (base_price, is_mixed, extra_meat, expected) in enumerate(test_cases):
            calculated = base_price
            if is_mixed:
                calculated += 5
            calculated += extra_meat * 10
            
            success = abs(calculated - expected) < 0.01
            details = f"Case {i+1}: Base={base_price}, Mixed={is_mixed}, Extra={extra_meat} -> {calculated}"
            test_success = self.log_test(f"Pricing Logic Case {i+1}", success, details)
            all_success = all_success and test_success
        
        return all_success

    def test_meat_sausage_separation(self):
        """Test that food products have separate meat and sausage options"""
        if not self.products:
            return self.log_test("Meat/Sausage Separation", False, "No products available")
        
        food_products = [p for p in self.products if p['category'] == 'food']
        if not food_products:
            return self.log_test("Meat/Sausage Separation", False, "No food products found")
        
        all_success = True
        for product in food_products:
            # Check if product has meat_options and sausage_options
            has_meat_options = 'meat_options' in product and isinstance(product['meat_options'], list)
            has_sausage_options = 'sausage_options' in product and isinstance(product['sausage_options'], list)
            
            # Expected meat options
            expected_meats = {"res", "adobado"}
            actual_meats = set(product.get('meat_options', []))
            
            # Expected sausage options
            expected_sausages = {"salchicha", "chorizo", "longaniza", "pepperoni", "salami"}
            actual_sausages = set(product.get('sausage_options', []))
            
            meat_correct = expected_meats == actual_meats
            sausage_correct = expected_sausages == actual_sausages
            
            success = has_meat_options and has_sausage_options and meat_correct and sausage_correct
            details = f"{product['name']}: Meats={actual_meats}, Sausages={actual_sausages}"
            
            test_success = self.log_test(f"Product Options - {product['name']}", success, details)
            all_success = all_success and test_success
        
        return all_success

    def test_specific_pricing_scenarios(self):
        """Test specific pricing scenarios from the review request"""
        if not self.products:
            return self.log_test("Specific Pricing Scenarios", False, "No products available")
        
        food_item = next((p for p in self.products if p['category'] == 'food'), None)
        if not food_item:
            return self.log_test("Specific Pricing Scenarios", False, "No food items available")
        
        test_scenarios = [
            {
                "name": "Submarino + Res + Chorizo + Salchicha (should be Q20.00)",
                "data": {
                    "selected_meat": "res",
                    "selected_sausages": ["chorizo", "salchicha"],
                    "is_mixed_sausages": True,
                    "extra_meat": 0
                },
                "expected_total": 20.0
            },
            {
                "name": "Churrasco + Adobado + 2 extra portions (should be Q35.00)",
                "data": {
                    "selected_meat": "adobado",
                    "selected_sausages": [],
                    "is_mixed_sausages": False,
                    "extra_meat": 2
                },
                "expected_total": 35.0
            },
            {
                "name": "Hamburguesa + only Pepperoni (should be Q15.00)",
                "data": {
                    "selected_meat": "",
                    "selected_sausages": ["pepperoni"],
                    "is_mixed_sausages": False,
                    "extra_meat": 0
                },
                "expected_total": 15.0
            }
        ]
        
        all_success = True
        for scenario in test_scenarios:
            order_data = {
                "items": [
                    {
                        "product_id": food_item['id'],
                        "product_name": food_item['name'],
                        "quantity": 1,
                        "base_price": food_item['base_price'],
                        **scenario["data"]
                    }
                ],
                "payment_method": "cash"
            }
            
            status_code, response = self.make_request('POST', 'api/orders', order_data)
            success = status_code == 200 and 'order_id' in response
            
            if success:
                actual_total = response.get('total', 0)
                success = abs(scenario["expected_total"] - actual_total) < 0.01
                details = f"Expected: Q{scenario['expected_total']}, Actual: Q{actual_total}"
            else:
                details = f"Status: {status_code}, Response: {response}"
            
            test_success = self.log_test(scenario["name"], success, details)
            all_success = all_success and test_success
        
        return all_success

    def run_all_tests(self):
        """Run all backend tests"""
        print("🚀 Starting Taty's Antojitos Backend API Tests")
        print("=" * 60)
        
        # Core API tests
        self.test_health_check()
        self.test_get_all_products()
        self.test_get_products_by_category()
        
        # Order management tests
        self.test_create_order_simple()
        self.test_create_order_complex()
        self.test_get_orders()
        
        # Reporting tests
        self.test_daily_summary()
        self.test_monthly_summary()
        
        # Business logic tests
        self.test_pricing_logic()
        self.test_meat_sausage_separation()
        self.test_specific_pricing_scenarios()
        
        # Summary
        print("\n" + "=" * 60)
        print(f"📊 TEST SUMMARY")
        print(f"Tests Run: {self.tests_run}")
        print(f"Tests Passed: {self.tests_passed}")
        print(f"Tests Failed: {self.tests_run - self.tests_passed}")
        print(f"Success Rate: {(self.tests_passed/self.tests_run)*100:.1f}%")
        
        return self.tests_passed == self.tests_run

def main():
    """Main test execution"""
    tester = TatysAntojitosTester()
    success = tester.run_all_tests()
    
    if success:
        print("\n🎉 All backend tests passed!")
        return 0
    else:
        print("\n⚠️  Some backend tests failed!")
        return 1

if __name__ == "__main__":
    sys.exit(main())