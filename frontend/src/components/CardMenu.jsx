import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { resolveImageUrl, DEFAULT_FOOD_PLACEHOLDER } from '../utils/imageUtils';
import './CardMenu.css';
import Button from './Button';

const CardMenu = ({
  id,
  image,
  category,
  name,
  description,
  rating,
  reviewCount,
  ingredients = [],
  price,
  calories,
  protein,
  badge,
  isFavorite = false,
  onFavorite,
  onAddToCart
}) => {
  // Handle image URL resolution with safe fallback
  const imageUrl = resolveImageUrl(image, DEFAULT_FOOD_PLACEHOLDER);

  return (
    <motion.article
      className="farsly-card-menu"
      whileHover={{ y: -4 }}
      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
    >
      <div className="farsly-card-menu-image-wrapper">
        {id ? (
          <Link to={`/menu/${id}`} className="farsly-card-menu-link">
            <img
              src={imageUrl}
              alt={name}
              className="farsly-card-menu-image"
              loading="lazy"
              onError={(e) => {
                e.currentTarget.onerror = null;
                e.currentTarget.src = DEFAULT_FOOD_PLACEHOLDER;
              }}
            />
          </Link>
        ) : (
          <img
            src={imageUrl}
            alt={name}
            className="farsly-card-menu-image"
            loading="lazy"
            onError={(e) => {
              e.currentTarget.onerror = null;
              e.currentTarget.src = DEFAULT_FOOD_PLACEHOLDER;
            }}
          />
        )}
        
        {badge && (
          <div className="farsly-card-menu-badge">
            {badge}
          </div>
        )}

        <motion.button 
          className={`farsly-card-menu-favorite ${isFavorite ? 'active' : ''}`}
          onClick={(e) => { e.preventDefault(); e.stopPropagation(); onFavorite(); }}
          aria-label={isFavorite ? "Remove from favorites" : "Add to favorites"}
          whileTap={{ scale: 0.85 }}
          whileHover={{ scale: 1.08 }}
          transition={{ type: 'spring', stiffness: 400, damping: 20 }}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill={isFavorite ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path>
          </svg>
        </motion.button>
      </div>

      <div className="farsly-card-menu-content">
        <div className="farsly-card-menu-meta">
          <span className="farsly-card-menu-category">{category}</span>
          <span className="farsly-card-menu-rating">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" stroke="none">
               <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"></path>
            </svg>
            {rating} ({reviewCount})
          </span>
        </div>

        {id ? (
          <Link to={`/menu/${id}`} className="farsly-card-menu-title-link">
            <h3 className="farsly-card-menu-title">{name}</h3>
          </Link>
        ) : (
          <h3 className="farsly-card-menu-title">{name}</h3>
        )}
        
        <p className="farsly-card-menu-description">{description}</p>

        {ingredients.length > 0 && (
          <div className="farsly-card-menu-ingredients">
            {ingredients.map((ingredient, index) => (
              <span key={index} className="farsly-card-menu-ingredient-chip">
                {ingredient}
              </span>
            ))}
          </div>
        )}

        <div className="farsly-card-menu-footer">
          <div className="farsly-card-menu-price-info">
            <span className="farsly-card-menu-price">{price}</span>
            <span className="farsly-card-menu-nutrition">
              {calories} kcal &bull; {protein} protein
            </span>
          </div>
          
          <Button variant="accent" onClick={(e) => { e.preventDefault(); e.stopPropagation(); onAddToCart(); }} className="farsly-card-menu-cta">
            Add to cart
          </Button>
        </div>
      </div>
    </motion.article>
  );
};

export default CardMenu;
