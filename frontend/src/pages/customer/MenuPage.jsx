import { useState, useContext, useEffect } from 'react';
import { motion } from 'framer-motion';
import { ShopContext } from '../../context/ShopContext';
import { AuthContext } from '../../context/AuthContext';
import Navbar from '../../components/Navbar';
import PageHeader from '../../components/PageHeader';
import CardMenu from '../../components/CardMenu';
import EmptyState from '../../components/EmptyState';
import { StaggerGrid, StaggerItem } from '../../components/Motion';
import { useNavigate } from 'react-router-dom';
import { apiGetMenu } from '../../utils/api';
import './MenuPage.css';

const customerLinks = [
  { label: 'Home', href: '/' },
  { label: 'Menu', href: '/menu' },
  { label: 'Membership', href: '/membership' },
];

const CATEGORIES = ['All', 'Poke', 'Salads', 'Drinks', 'Seasonal'];

const MenuPage = () => {
  const { toggleFavorite, isFavorite, addToCart, cartCount, favorites } = useContext(ShopContext);
  const { user, logout } = useContext(AuthContext);
  const navigate = useNavigate();
  const [activeCategory, setActiveCategory] = useState('All');
  const [menuItems, setMenuItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let isMounted = true;
    apiGetMenu()
      .then((data) => {
        if (isMounted) {
          const list = Array.isArray(data) ? data : [];
          setMenuItems(list.filter((item) => item.available !== false));
          setLoading(false);
        }
      })
      .catch((err) => {
        if (isMounted) {
          setError(err.message || 'Failed to load menu items');
          setLoading(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, []);

  const filteredData = activeCategory === 'All' 
    ? menuItems 
    : menuItems.filter((item) => item.category === activeCategory);

  return (
    <div className="menu-page page">
      <Navbar
        brand="FARSLY"
        links={customerLinks}
        activePath=""
        favoriteCount={favorites.length}
        cartCount={cartCount}
        showFavorites={true}
        showCart={true}
        showAuth={true}
        user={user}
        onLogin={() => navigate('/login')}
        onSignup={() => navigate('/signup')}
        onLogout={() => { logout(); navigate('/'); }}
        onFavoriteClick={() => navigate('/favorites')}
        onCartClick={() => navigate('/cart')}
      />

      <main className="page-shell container">
        <PageHeader 
          title="Explore the Menu"
          description="Fresh ingredients. Thoughtful combinations. Made your way."
        />

        <div className="menu-filters-wrapper">
          <ul className="menu-filters">
            {CATEGORIES.map((category) => (
              <li key={category}>
                <motion.button
                  whileTap={{ scale: 0.96 }}
                  className={`menu-filter-btn ${activeCategory === category ? 'active' : ''}`}
                  onClick={() => setActiveCategory(category)}
                >
                  {category}
                </motion.button>
              </li>
            ))}
          </ul>
        </div>

        {loading ? (
          <div className="farsly-skeleton-grid" aria-label="Loading menu">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div key={n} className="farsly-skeleton farsly-skeleton-card" />
            ))}
          </div>
        ) : error ? (
          <EmptyState
            title="Unable to load menu"
            message={error}
            actionLabel="Try Again"
            onAction={() => {
              setLoading(true);
              setError(null);
              apiGetMenu()
                .then((data) => {
                  const list = Array.isArray(data) ? data : [];
                  setMenuItems(list.filter((item) => item.available !== false));
                  setLoading(false);
                })
                .catch((err) => {
                  setError(err.message || 'Failed to load menu items');
                  setLoading(false);
                });
            }}
          />
        ) : filteredData.length === 0 ? (
          <EmptyState
            title="No dishes found"
            message="Try exploring another category."
            actionLabel="View All"
            onAction={() => setActiveCategory('All')}
          />
        ) : (
          <StaggerGrid key={activeCategory} className="menu-grid">
            {filteredData.map((item) => (
              <StaggerItem key={item.id}>
                <CardMenu
                  id={item.id}
                  image={item.image}
                  category={item.category}
                  name={item.name}
                  description={item.description}
                  rating={item.rating}
                  reviewCount={item.reviewCount}
                  ingredients={item.ingredients}
                  price={item.price}
                  calories={item.calories}
                  protein={item.protein}
                  badge={item.badge}
                  isFavorite={isFavorite(item.id)}
                  onFavorite={() => toggleFavorite(item)}
                  onAddToCart={() => addToCart(item)}
                />
              </StaggerItem>
            ))}
          </StaggerGrid>
        )}


      </main>
    </div>
  );
};

export default MenuPage;
