import { Routes, Route, useLocation } from 'react-router-dom';
import { MotionConfig, AnimatePresence } from 'framer-motion';
import { AuthProvider } from './context/AuthProvider';
import { ShopProvider } from './context/ShopProvider';
import { OrdersProvider } from './context/OrdersContext';
import ProtectedRoute from './components/ProtectedRoute';
import { PageTransition } from './components/Motion';
import FarrelAssistant from './components/FarrelAssistant';
import LoginPage from './pages/LoginPage';
import HomePage from './pages/customer/HomePage';
import RegisterPage from './pages/RegisterPage';
import Favorites from './pages/customer/Favorites';
import Cart from './pages/customer/Cart';
import Checkout from './pages/customer/Checkout';
import MenuPage from './pages/customer/MenuPage';
import FoodDetail from './pages/customer/FoodDetail';
import OrderTracking from './pages/customer/OrderTracking';
import MembershipPage from './pages/customer/MembershipPage';
import CustomerDashboard from './pages/customer/CustomerDashboard';
import RestaurantDashboard, { Orders, Inventory } from './pages/restaurant';
import NotFound from './pages/NotFound';

function CustomerPlaceholder({ title }) {
  return <div style={{ padding: 40, fontFamily: 'sans-serif' }}><h1>{title}</h1></div>;
}

function AnimatedRoutes() {
  const location = useLocation();

  return (
    <AnimatePresence mode="wait">
      <Routes location={location} key={location.pathname}>
        <Route path="/" element={<PageTransition><HomePage /></PageTransition>} />
        <Route path="/login" element={<PageTransition><LoginPage /></PageTransition>} />
        <Route path="/signup" element={<PageTransition><RegisterPage /></PageTransition>} />

        {/* Public Customer Routes */}
        <Route path="/menu" element={<PageTransition><MenuPage /></PageTransition>} />
        <Route path="/menu/:id" element={<PageTransition><FoodDetail /></PageTransition>} />
        <Route path="/favorites" element={<PageTransition><Favorites /></PageTransition>} />
        <Route path="/cart" element={<PageTransition><Cart /></PageTransition>} />
        <Route path="/membership" element={<PageTransition><MembershipPage /></PageTransition>} />

        {/* Protected Customer Routes */}
        <Route
          path="/customer"
          element={
            <ProtectedRoute requiredRole="customer">
              <PageTransition><CustomerDashboard /></PageTransition>
            </ProtectedRoute>
          }
        />
        <Route
          path="/customer/checkout"
          element={
            <ProtectedRoute requiredRole="customer">
              <PageTransition><Checkout /></PageTransition>
            </ProtectedRoute>
          }
        />
        <Route
          path="/customer/track"
          element={
            <ProtectedRoute requiredRole="customer">
              <PageTransition><OrderTracking /></PageTransition>
            </ProtectedRoute>
          }
        />
        <Route
          path="/customer/track/:id"
          element={
            <ProtectedRoute requiredRole="customer">
              <PageTransition><OrderTracking /></PageTransition>
            </ProtectedRoute>
          }
        />

        {/* Protected Restaurant Routes */}
        <Route
          path="/restaurant"
          element={
            <ProtectedRoute requiredRole="restaurant">
              <PageTransition><RestaurantDashboard /></PageTransition>
            </ProtectedRoute>
          }
        />
        <Route
          path="/restaurant/orders"
          element={
            <ProtectedRoute requiredRole="restaurant">
              <PageTransition><Orders /></PageTransition>
            </ProtectedRoute>
          }
        />
        <Route
          path="/restaurant/kitchen"
          element={
            <ProtectedRoute requiredRole="restaurant">
              <PageTransition><CustomerPlaceholder title="Restaurant Kitchen" /></PageTransition>
            </ProtectedRoute>
          }
        />
        <Route
          path="/restaurant/inventory"
          element={
            <ProtectedRoute requiredRole="restaurant">
              <PageTransition><Inventory /></PageTransition>
            </ProtectedRoute>
          }
        />

        <Route path="*" element={<PageTransition><NotFound /></PageTransition>} />
      </Routes>
    </AnimatePresence>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <AuthProvider>
        <ShopProvider>
          <OrdersProvider>
            <AnimatedRoutes />
            <FarrelAssistant />
          </OrdersProvider>
        </ShopProvider>
      </AuthProvider>
    </MotionConfig>
  );
}
