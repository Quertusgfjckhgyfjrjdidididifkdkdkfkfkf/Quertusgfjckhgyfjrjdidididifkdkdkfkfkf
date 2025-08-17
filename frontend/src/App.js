import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Card, CardContent, CardHeader, CardTitle } from './components/ui/card';
import { Button } from './components/ui/button';
import { Input } from './components/ui/input';
import { Label } from './components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './components/ui/tabs';
import { Badge } from './components/ui/badge';
import { Separator } from './components/ui/separator';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from './components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from './components/ui/table';
import { Calendar, ShoppingCart, BarChart3, Settings, Plus, Minus, DollarSign, CreditCard, TrendingUp } from 'lucide-react';

import './App.css';

const API_BASE_URL = process.env.REACT_APP_BACKEND_URL;

function App() {
  const [activeTab, setActiveTab] = useState('orders');
  const [products, setProducts] = useState([]);
  const [currentOrder, setCurrentOrder] = useState([]);
  const [paymentMethod, setPaymentMethod] = useState('cash');
  const [loading, setLoading] = useState(false);
  const [orders, setOrders] = useState([]);
  const [dailySummary, setDailySummary] = useState(null);
  const [monthlySummary, setMonthlySummary] = useState(null);
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());

  useEffect(() => {
    fetchProducts();
    fetchTodaysSummary();
  }, []);

  const fetchProducts = async () => {
    try {
      const response = await axios.get(`${API_BASE_URL}/api/products`);
      setProducts(response.data.products);
    } catch (error) {
      console.error('Error fetching products:', error);
    }
  };

  const fetchOrders = async (date = null) => {
    try {
      const url = date ? `${API_BASE_URL}/api/orders?date=${date}` : `${API_BASE_URL}/api/orders`;
      const response = await axios.get(url);
      setOrders(response.data.orders);
    } catch (error) {
      console.error('Error fetching orders:', error);
    }
  };

  const fetchTodaysSummary = async () => {
    try {
      const today = new Date().toISOString().split('T')[0];
      const response = await axios.get(`${API_BASE_URL}/api/daily-summary/${today}`);
      setDailySummary(response.data);
    } catch (error) {
      console.error('Error fetching daily summary:', error);
    }
  };

  const fetchDailySummary = async (date) => {
    try {
      const response = await axios.get(`${API_BASE_URL}/api/daily-summary/${date}`);
      setDailySummary(response.data);
    } catch (error) {
      console.error('Error fetching daily summary:', error);
    }
  };

  const fetchMonthlySummary = async (year, month) => {
    try {
      const response = await axios.get(`${API_BASE_URL}/api/monthly-summary/${year}/${month}`);
      setMonthlySummary(response.data);
    } catch (error) {
      console.error('Error fetching monthly summary:', error);
    }
  };

  const addToOrder = (product) => {
    const existingItem = currentOrder.find(item => 
      item.product_id === product.id && 
      item.selected_meat === "" &&
      JSON.stringify(item.selected_sausages) === JSON.stringify([]) &&
      item.is_mixed_sausages === false &&
      item.extra_meat === 0
    );

    if (existingItem) {
      setCurrentOrder(currentOrder.map(item => 
        item === existingItem 
          ? { ...item, quantity: item.quantity + 1 }
          : item
      ));
    } else {
      const newItem = {
        product_id: product.id,
        product_name: product.name,
        quantity: 1,
        base_price: product.base_price,
        selected_meat: "",
        selected_sausages: [],
        is_mixed_sausages: false,
        extra_meat: 0,
        item_total: product.base_price
      };
      setCurrentOrder([...currentOrder, newItem]);
    }
  };

  const updateOrderItem = (index, updates) => {
    const updatedOrder = [...currentOrder];
    updatedOrder[index] = { ...updatedOrder[index], ...updates };
    
    // Recalculate item total
    const item = updatedOrder[index];
    let price = item.base_price;
    
    // Check if mixed sausages (multiple sausages selected)
    const sausageCount = (item.selected_sausages || []).length;
    if (item.is_mixed_sausages && sausageCount > 1) {
      price += 5;
    }
    
    // Add extra meat cost
    const extraMeat = item.extra_meat || 0;
    price += extraMeat * 10;
    
    updatedOrder[index].item_total = price * item.quantity;
    setCurrentOrder(updatedOrder);
  };

  const removeFromOrder = (index) => {
    setCurrentOrder(currentOrder.filter((_, i) => i !== index));
  };

  const calculateOrderTotal = () => {
    return currentOrder.reduce((total, item) => total + item.item_total, 0);
  };

  const submitOrder = async () => {
    if (currentOrder.length === 0) return;

    setLoading(true);
    try {
      const orderData = {
        items: currentOrder,
        payment_method: paymentMethod
      };

      await axios.post(`${API_BASE_URL}/api/orders`, orderData);
      setCurrentOrder([]);
      setPaymentMethod('cash');
      fetchTodaysSummary();
      alert('¡Pedido registrado exitosamente!');
    } catch (error) {
      console.error('Error submitting order:', error);
      alert('Error al registrar el pedido');
    } finally {
      setLoading(false);
    }
  };

  const updateProduct = async (productId, updates) => {
    try {
      await axios.put(`${API_BASE_URL}/api/products/${productId}`, updates);
      fetchProducts();
      alert('Producto actualizado exitosamente');
    } catch (error) {
      console.error('Error updating product:', error);
      alert('Error al actualizar producto');
    }
  };

  const foodCategories = {
    food: products.filter(p => p.category === 'food'),
    drinks: products.filter(p => p.category === 'drinks'),
    snacks: products.filter(p => p.category === 'snacks')
  };

  const formatCurrency = (amount) => `Q${amount.toFixed(2)}`;

  return (
    <div className="min-h-screen bg-gradient-to-br from-orange-50 via-red-50 to-yellow-50">
      {/* Header */}
      <header className="bg-white shadow-sm border-b-2 border-orange-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 bg-gradient-to-r from-orange-500 to-red-500 rounded-lg flex items-center justify-center">
                <ShoppingCart className="h-6 w-6 text-white" />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-gray-900">Taty's Antojitos</h1>
                <p className="text-sm text-gray-600">Sistema de Ventas</p>
              </div>
            </div>
            {dailySummary && (
              <div className="flex items-center space-x-4">
                <div className="text-right">
                  <p className="text-sm text-gray-600">Ventas de Hoy</p>
                  <p className="text-lg font-semibold text-green-600">
                    {formatCurrency(dailySummary.total_sales)}
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
          <TabsList className="grid w-full grid-cols-4 bg-white/70 backdrop-blur-sm">
            <TabsTrigger value="orders" className="flex items-center space-x-2">
              <ShoppingCart className="h-4 w-4" />
              <span>Pedidos</span>
            </TabsTrigger>
            <TabsTrigger value="reports" className="flex items-center space-x-2">
              <BarChart3 className="h-4 w-4" />
              <span>Reportes</span>
            </TabsTrigger>
            <TabsTrigger value="history" className="flex items-center space-x-2">
              <Calendar className="h-4 w-4" />
              <span>Historial</span>
            </TabsTrigger>
            <TabsTrigger value="settings" className="flex items-center space-x-2">
              <Settings className="h-4 w-4" />
              <span>Configuración</span>
            </TabsTrigger>
          </TabsList>

          {/* Orders Tab */}
          <TabsContent value="orders" className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Menu */}
              <div className="lg:col-span-2 space-y-6">
                {/* Food Items */}
                <Card className="bg-white/80 backdrop-blur-sm">
                  <CardHeader>
                    <CardTitle className="text-orange-800">🍖 Comida Principal</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      {foodCategories.food.map((product) => (
                        <Card key={product.id} className="cursor-pointer hover:shadow-md transition-shadow border-2 hover:border-orange-200">
                          <CardContent className="p-4 text-center">
                            <h3 className="font-semibold text-gray-900">{product.name}</h3>
                            <p className="text-2xl font-bold text-orange-600 mt-2">
                              {formatCurrency(product.base_price)}
                            </p>
                            <Button 
                              onClick={() => addToOrder(product)}
                              className="w-full mt-3 bg-orange-500 hover:bg-orange-600"
                            >
                              Agregar
                            </Button>
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  </CardContent>
                </Card>

                {/* Drinks */}
                <Card className="bg-white/80 backdrop-blur-sm">
                  <CardHeader>
                    <CardTitle className="text-blue-800">🥤 Bebidas</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      {foodCategories.drinks.map((product) => (
                        <Card key={product.id} className="cursor-pointer hover:shadow-md transition-shadow border-2 hover:border-blue-200">
                          <CardContent className="p-4 text-center">
                            <h3 className="font-semibold text-gray-900">{product.name}</h3>
                            <p className="text-xl font-bold text-blue-600 mt-2">
                              {formatCurrency(product.base_price)}
                            </p>
                            <Button 
                              onClick={() => addToOrder(product)}
                              className="w-full mt-3 bg-blue-500 hover:bg-blue-600"
                            >
                              Agregar
                            </Button>
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  </CardContent>
                </Card>

                {/* Snacks */}
                <Card className="bg-white/80 backdrop-blur-sm">
                  <CardHeader>
                    <CardTitle className="text-yellow-800">🌮 Snacks</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      {foodCategories.snacks.map((product) => (
                        <Card key={product.id} className="cursor-pointer hover:shadow-md transition-shadow border-2 hover:border-yellow-200">
                          <CardContent className="p-4 text-center">
                            <h3 className="font-semibold text-gray-900">{product.name}</h3>
                            <p className="text-xl font-bold text-yellow-600 mt-2">
                              {formatCurrency(product.base_price)}
                            </p>
                            <Button 
                              onClick={() => addToOrder(product)}
                              className="w-full mt-3 bg-yellow-500 hover:bg-yellow-600"
                            >
                              Agregar
                            </Button>
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* Order Summary */}
              <div className="space-y-4">
                <Card className="bg-white/90 backdrop-blur-sm sticky top-4">
                  <CardHeader>
                    <CardTitle className="flex items-center justify-between">
                      <span>Pedido Actual</span>
                      <Badge variant="secondary">{currentOrder.length} items</Badge>
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {currentOrder.length === 0 ? (
                      <p className="text-gray-500 text-center py-8">No hay items en el pedido</p>
                    ) : (
                      <>
                        {currentOrder.map((item, index) => (
                          <div key={index} className="space-y-3 p-3 bg-gray-50 rounded-lg">
                            <div className="flex items-center justify-between">
                              <h4 className="font-medium">{item.product_name}</h4>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => removeFromOrder(index)}
                                className="text-red-600 hover:text-red-700"
                              >
                                ×
                              </Button>
                            </div>
                            
                            <div className="flex items-center justify-between">
                              <div className="flex items-center space-x-2">
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => updateOrderItem(index, { quantity: Math.max(1, item.quantity - 1) })}
                                >
                                  <Minus className="h-3 w-3" />
                                </Button>
                                <span className="w-8 text-center">{item.quantity}</span>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => updateOrderItem(index, { quantity: item.quantity + 1 })}
                                >
                                  <Plus className="h-3 w-3" />
                                </Button>
                              </div>
                              <span className="font-semibold">{formatCurrency(item.item_total)}</span>
                            </div>

                            {/* Options for food items */}
                            {products.find(p => p.id === item.product_id)?.meat_options?.length > 0 && (
                              <div className="space-y-3">
                                {/* Meat Selection */}
                                <div className="space-y-2">
                                  <Label className="text-xs text-gray-600">Carne:</Label>
                                  <select 
                                    value={item.selected_meat || ''} 
                                    onChange={(e) => updateOrderItem(index, { selected_meat: e.target.value })}
                                    className="w-full h-8 px-3 py-1 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-orange-500"
                                  >
                                    <option value="">Sin carne</option>
                                    {products.find(p => p.id === item.product_id)?.meat_options?.map((meat) => (
                                      <option key={meat} value={meat}>
                                        {meat.charAt(0).toUpperCase() + meat.slice(1)}
                                      </option>
                                    ))}
                                  </select>
                                </div>

                                {/* Sausage Selection */}
                                <div className="space-y-2">
                                  <Label className="text-xs text-gray-600">Embutidos:</Label>
                                  <div className="grid grid-cols-2 gap-1">
                                    {products.find(p => p.id === item.product_id)?.sausage_options?.map((sausage) => (
                                      <div key={sausage} className="flex items-center space-x-1">
                                        <input
                                          type="checkbox"
                                          id={`sausage-${index}-${sausage}`}
                                          checked={item.selected_sausages?.includes(sausage) || false}
                                          onChange={(e) => {
                                            const currentSausages = item.selected_sausages || [];
                                            const updatedSausages = e.target.checked
                                              ? [...currentSausages, sausage]
                                              : currentSausages.filter(s => s !== sausage);
                                            updateOrderItem(index, { 
                                              selected_sausages: updatedSausages,
                                              is_mixed_sausages: updatedSausages.length > 1
                                            });
                                          }}
                                          className="rounded text-xs"
                                        />
                                        <Label htmlFor={`sausage-${index}-${sausage}`} className="text-xs">
                                          {sausage.charAt(0).toUpperCase() + sausage.slice(1)}
                                        </Label>
                                      </div>
                                    ))}
                                  </div>
                                  
                                  {/* Mixed sausages indicator */}
                                  {(item.selected_sausages?.length || 0) > 1 && (
                                    <div className="bg-yellow-50 p-2 rounded text-xs">
                                      <span className="text-yellow-700">🌟 Mixto embutidos: +Q5.00</span>
                                    </div>
                                  )}
                                </div>

                                {/* Extra meat */}
                                <div className="flex items-center justify-between">
                                  <Label className="text-xs">Carne Extra:</Label>
                                  <div className="flex items-center space-x-1">
                                    <Button
                                      variant="outline"
                                      size="sm"
                                      onClick={() => updateOrderItem(index, { extra_meat: Math.max(0, (item.extra_meat || 0) - 1) })}
                                    >
                                      <Minus className="h-3 w-3" />
                                    </Button>
                                    <span className="w-6 text-center text-xs">{item.extra_meat || 0}</span>
                                    <Button
                                      variant="outline"
                                      size="sm"
                                      onClick={() => updateOrderItem(index, { extra_meat: (item.extra_meat || 0) + 1 })}
                                    >
                                      <Plus className="h-3 w-3" />
                                    </Button>
                                  </div>
                                </div>
                                
                                {(item.extra_meat || 0) > 0 && (
                                  <div className="bg-blue-50 p-2 rounded text-xs">
                                    <span className="text-blue-700">
                                      🥩 {item.extra_meat} porción{item.extra_meat > 1 ? 'es' : ''} extra: +Q{item.extra_meat * 10}.00
                                    </span>
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        ))}

                        <Separator />

                        <div className="space-y-3">
                          <div className="flex items-center justify-between text-lg font-semibold">
                            <span>Total:</span>
                            <span className="text-green-600">{formatCurrency(calculateOrderTotal())}</span>
                          </div>

                          <div className="space-y-2">
                            <Label>Método de Pago:</Label>
                            <Select value={paymentMethod} onValueChange={setPaymentMethod}>
                              <SelectTrigger>
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="cash">
                                  <div className="flex items-center space-x-2">
                                    <DollarSign className="h-4 w-4" />
                                    <span>Efectivo</span>
                                  </div>
                                </SelectItem>
                                <SelectItem value="card">
                                  <div className="flex items-center space-x-2">
                                    <CreditCard className="h-4 w-4" />
                                    <span>Tarjeta</span>
                                  </div>
                                </SelectItem>
                              </SelectContent>
                            </Select>
                          </div>

                          <Button 
                            onClick={submitOrder} 
                            disabled={loading || currentOrder.length === 0}
                            className="w-full bg-green-600 hover:bg-green-700"
                          >
                            {loading ? 'Procesando...' : 'Confirmar Pedido'}
                          </Button>
                        </div>
                      </>
                    )}
                  </CardContent>
                </Card>
              </div>
            </div>
          </TabsContent>

          {/* Reports Tab */}
          <TabsContent value="reports" className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Daily Report */}
              <Card className="bg-white/80 backdrop-blur-sm">
                <CardHeader>
                  <CardTitle>Reporte Diario</CardTitle>
                  <div className="flex items-center space-x-2">
                    <Label>Fecha:</Label>
                    <Input
                      type="date"
                      value={selectedDate}
                      onChange={(e) => setSelectedDate(e.target.value)}
                      className="w-auto"
                    />
                    <Button onClick={() => fetchDailySummary(selectedDate)}>Ver</Button>
                  </div>
                </CardHeader>
                <CardContent>
                  {dailySummary ? (
                    <div className="space-y-4">
                      <div className="grid grid-cols-2 gap-4">
                        <div className="bg-green-50 p-4 rounded-lg">
                          <p className="text-sm text-gray-600">Efectivo</p>
                          <p className="text-xl font-bold text-green-600">
                            {formatCurrency(dailySummary.cash_total)}
                          </p>
                        </div>
                        <div className="bg-blue-50 p-4 rounded-lg">
                          <p className="text-sm text-gray-600">Tarjeta</p>
                          <p className="text-xl font-bold text-blue-600">
                            {formatCurrency(dailySummary.card_total)}
                          </p>
                        </div>
                      </div>
                      <div className="bg-orange-50 p-4 rounded-lg">
                        <p className="text-sm text-gray-600">Total del Día</p>
                        <p className="text-2xl font-bold text-orange-600">
                          {formatCurrency(dailySummary.total_sales)}
                        </p>
                      </div>
                      <div className="bg-gray-50 p-4 rounded-lg">
                        <p className="text-sm text-gray-600">Órdenes</p>
                        <p className="text-xl font-bold text-gray-800">
                          {dailySummary.orders_count}
                        </p>
                      </div>
                    </div>
                  ) : (
                    <p className="text-gray-500">Selecciona una fecha para ver el reporte</p>
                  )}
                </CardContent>
              </Card>

              {/* Monthly Report */}
              <Card className="bg-white/80 backdrop-blur-sm">
                <CardHeader>
                  <CardTitle>Reporte Mensual</CardTitle>
                  <div className="flex items-center space-x-2">
                    <Select value={selectedMonth.toString()} onValueChange={(value) => setSelectedMonth(parseInt(value))}>
                      <SelectTrigger className="w-32">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {Array.from({ length: 12 }, (_, i) => (
                          <SelectItem key={i + 1} value={(i + 1).toString()}>
                            {new Date(2024, i).toLocaleString('es', { month: 'long' })}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Select value={selectedYear.toString()} onValueChange={(value) => setSelectedYear(parseInt(value))}>
                      <SelectTrigger className="w-24">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {Array.from({ length: 5 }, (_, i) => (
                          <SelectItem key={2020 + i} value={(2020 + i).toString()}>
                            {2020 + i}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Button onClick={() => fetchMonthlySummary(selectedYear, selectedMonth)}>Ver</Button>
                  </div>
                </CardHeader>
                <CardContent>
                  {monthlySummary ? (
                    <div className="space-y-4">
                      <div className="grid grid-cols-2 gap-4">
                        <div className="bg-green-50 p-4 rounded-lg">
                          <p className="text-sm text-gray-600">Efectivo</p>
                          <p className="text-xl font-bold text-green-600">
                            {formatCurrency(monthlySummary.total_cash)}
                          </p>
                        </div>
                        <div className="bg-blue-50 p-4 rounded-lg">
                          <p className="text-sm text-gray-600">Tarjeta</p>
                          <p className="text-xl font-bold text-blue-600">
                            {formatCurrency(monthlySummary.total_card)}
                          </p>
                        </div>
                      </div>
                      <div className="bg-orange-50 p-4 rounded-lg">
                        <p className="text-sm text-gray-600">Total del Mes</p>
                        <p className="text-2xl font-bold text-orange-600">
                          {formatCurrency(monthlySummary.total_sales)}
                        </p>
                      </div>
                      <div className="bg-gray-50 p-4 rounded-lg">
                        <p className="text-sm text-gray-600">Órdenes</p>
                        <p className="text-xl font-bold text-gray-800">
                          {monthlySummary.total_orders}
                        </p>
                      </div>
                    </div>
                  ) : (
                    <p className="text-gray-500">Selecciona un mes para ver el reporte</p>
                  )}
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* History Tab */}
          <TabsContent value="history" className="space-y-6">
            <Card className="bg-white/80 backdrop-blur-sm">
              <CardHeader>
                <CardTitle>Historial de Pedidos</CardTitle>
                <div className="flex items-center space-x-2">
                  <Input
                    type="date"
                    value={selectedDate}
                    onChange={(e) => setSelectedDate(e.target.value)}
                    className="w-auto"
                  />
                  <Button onClick={() => fetchOrders(selectedDate)}>Filtrar</Button>
                  <Button variant="outline" onClick={() => fetchOrders()}>Ver Todos</Button>
                </div>
              </CardHeader>
              <CardContent>
                {orders.length > 0 ? (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Fecha</TableHead>
                        <TableHead>Items</TableHead>
                        <TableHead>Total</TableHead>
                        <TableHead>Pago</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {orders.map((order) => (
                        <TableRow key={order.id}>
                          <TableCell>{order.date}</TableCell>
                          <TableCell>
                            {order.items.map((item, i) => (
                              <div key={i} className="text-sm">
                                {item.quantity}x {item.product_name}
                              </div>
                            ))}
                          </TableCell>
                          <TableCell className="font-medium">
                            {formatCurrency(order.total)}
                          </TableCell>
                          <TableCell>
                            <Badge variant={order.payment_method === 'cash' ? 'default' : 'secondary'}>
                              {order.payment_method === 'cash' ? 'Efectivo' : 'Tarjeta'}
                            </Badge>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                ) : (
                  <p className="text-gray-500 text-center py-8">No hay pedidos para mostrar</p>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Settings Tab */}
          <TabsContent value="settings" className="space-y-6">
            <Card className="bg-white/80 backdrop-blur-sm">
              <CardHeader>
                <CardTitle>Configuración de Productos</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-6">
                  {['food', 'drinks', 'snacks'].map((category) => (
                    <div key={category}>
                      <h3 className="text-lg font-semibold mb-4 capitalize">
                        {category === 'food' ? 'Comida' : category === 'drinks' ? 'Bebidas' : 'Snacks'}
                      </h3>
                      <div className="grid gap-4">
                        {products.filter(p => p.category === category).map((product) => (
                          <div key={product.id} className="flex items-center justify-between p-4 border rounded-lg">
                            <div>
                              <h4 className="font-medium">{product.name}</h4>
                              <p className="text-sm text-gray-600">{formatCurrency(product.base_price)}</p>
                            </div>
                            <Dialog>
                              <DialogTrigger asChild>
                                <Button variant="outline" size="sm">Editar</Button>
                              </DialogTrigger>
                              <DialogContent>
                                <DialogHeader>
                                  <DialogTitle>Editar {product.name}</DialogTitle>
                                </DialogHeader>
                                <div className="space-y-4">
                                  <div>
                                    <Label>Precio Base</Label>
                                    <Input
                                      type="number"
                                      step="0.01"
                                      defaultValue={product.base_price}
                                      onChange={(e) => {
                                        const newPrice = parseFloat(e.target.value);
                                        if (!isNaN(newPrice)) {
                                          updateProduct(product.id, { base_price: newPrice });
                                        }
                                      }}
                                    />
                                  </div>
                                </div>
                              </DialogContent>
                            </Dialog>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}

export default App;