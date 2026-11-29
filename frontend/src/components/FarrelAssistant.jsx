import { useState, useContext, useRef, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { ShopContext } from '../context/ShopContext';
import { apiAskFarrel } from '../utils/api';
import { resolveImageUrl, DEFAULT_FOOD_PLACEHOLDER } from '../utils/imageUtils';
import './FarrelAssistant.css';

const FLAVORS = [
  { id: 'fresh', label: 'Fresh' },
  { id: 'savory', label: 'Savory' },
  { id: 'spicy', label: 'Spicy' },
  { id: 'sweet', label: 'Sweet' },
];

const ACTIVITIES = [
  { id: 'post-workout', label: 'Post-Workout' },
  { id: 'work-study', label: 'Work / Study' },
  { id: 'chill', label: 'Chill' },
  { id: 'need-energy', label: 'Need Energy' },
];

export default function FarrelAssistant() {
  const location = useLocation();
  const { addToCart, applyPromo, appliedPromo } = useContext(ShopContext);

  const [isOpen, setIsOpen] = useState(false);
  const [flavor, setFlavor] = useState('');
  const [activity, setActivity] = useState('');
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [addedIds, setAddedIds] = useState({});
  const [messages, setMessages] = useState([
    {
      id: 'welcome',
      role: 'assistant',
      text: "Hi! I'm Farrel, your Farsly meal concierge. Tap your flavor or mood above, ask me what you're craving, or hit Surprise Me!",
      recommendations: [],
      promo: null,
    },
  ]);

  const scrollRef = useRef(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isOpen]);

  // Hide on restaurant staff portal and auth screens
  const hiddenPrefixes = ['/restaurant', '/login', '/signup'];
  if (hiddenPrefixes.some((p) => location.pathname.startsWith(p))) {
    return null;
  }

  const sendQuery = async ({ customMessage = '', surpriseMe = false, overrideFlavor = flavor, overrideActivity = activity } = {}) => {
    if (loading) return;

    const userText = surpriseMe
      ? 'Surprise me with something fresh!'
      : customMessage.trim() ||
        [
          overrideFlavor ? `${overrideFlavor} flavor` : '',
          overrideActivity ? `for ${overrideActivity.replace('-', ' ')}` : '',
        ]
          .filter(Boolean)
          .join(', ') ||
        'Recommend a meal for me';

    const userEntry = {
      id: `user-${Date.now()}`,
      role: 'user',
      text: userText,
    };

    const nextMessages = [...messages, userEntry];
    setMessages(nextMessages);
    setInput('');
    setLoading(true);

    try {
      const historyPayload = nextMessages
        .filter((m) => m.id !== 'welcome')
        .slice(-6)
        .map((m) => ({ role: m.role, text: m.text }));

      const data = await apiAskFarrel({
        message: customMessage.trim(),
        flavor: overrideFlavor || undefined,
        activity: overrideActivity || undefined,
        surpriseMe,
        history: historyPayload,
      });

      setMessages((prev) => [
        ...prev,
        {
          id: `farrel-${Date.now()}`,
          role: 'assistant',
          text: data.reply,
          recommendations: data.recommendations || [],
          promo: data.promo || null,
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          text: err.message || 'Sorry, I had trouble checking the kitchen menu. Please try again.',
          recommendations: [],
          promo: null,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleAddDish = (item) => {
    addToCart(item, 1);
    setAddedIds((prev) => ({ ...prev, [item.id]: true }));
    setTimeout(() => {
      setAddedIds((prev) => ({ ...prev, [item.id]: false }));
    }, 1800);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!input.trim() && !flavor && !activity) return;
    sendQuery({ customMessage: input, surpriseMe: false });
  };

  return (
    <>
      {!isOpen && (
        <motion.button
          type="button"
          className="farrel-launcher"
          onClick={() => setIsOpen(true)}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          whileHover={{ y: -2 }}
          whileTap={{ scale: 0.96 }}
          aria-label="Ask Farrel AI Meal Assistant"
        >
          <span className="farrel-launcher-dot" />
          <span>Ask Farrel</span>
        </motion.button>
      )}

      <AnimatePresence>
        {isOpen && (
          <motion.div
            className="farrel-backdrop"
            onClick={() => setIsOpen(false)}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
          >
            <motion.aside
              className="farrel-panel"
              onClick={(e) => e.stopPropagation()}
              initial={{ opacity: 0, x: 24 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 24 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              aria-label="Farrel Meal Assistant"
            >
              <header className="farrel-header">
                <div className="farrel-title-wrap">
                  <div className="farrel-avatar">F</div>
                  <div>
                    <h2 className="farrel-name">Farrel</h2>
                    <span className="farrel-sub">Guided Meal Concierge</span>
                  </div>
                </div>
                <button
                  type="button"
                  className="farrel-close"
                  onClick={() => setIsOpen(false)}
                  aria-label="Close Farrel"
                >
                  &times;
                </button>
              </header>

              {/* Guided Preference Chips & Surprise Me */}
              <div className="farrel-controls">
                <div className="farrel-chip-group">
                  <span className="farrel-chip-label">Flavor</span>
                  {FLAVORS.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      className={`farrel-chip ${flavor === f.id ? 'active' : ''}`}
                      onClick={() => setFlavor((prev) => (prev === f.id ? '' : f.id))}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>

                <div className="farrel-chip-group">
                  <span className="farrel-chip-label">Mood</span>
                  {ACTIVITIES.map((a) => (
                    <button
                      key={a.id}
                      type="button"
                      className={`farrel-chip ${activity === a.id ? 'active' : ''}`}
                      onClick={() => setActivity((prev) => (prev === a.id ? '' : a.id))}
                    >
                      {a.label}
                    </button>
                  ))}
                </div>

                <div style={{ display: 'flex', gap: '8px' }}>
                  <button
                    type="button"
                    className="farrel-surprise-btn"
                    onClick={() => sendQuery({ surpriseMe: true })}
                    disabled={loading}
                  >
                    <span>✨ Surprise Me!</span>
                  </button>
                  {(flavor || activity) && (
                    <button
                      type="button"
                      className="farrel-send-btn"
                      onClick={() => sendQuery({ surpriseMe: false })}
                      disabled={loading}
                    >
                      Match
                    </button>
                  )}
                </div>
              </div>

              {/* Conversation Thread */}
              <div ref={scrollRef} className="farrel-messages">
                {messages.map((msg) => (
                  <div key={msg.id} style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    <div className={`farrel-bubble farrel-bubble--${msg.role}`}>
                      {msg.text}
                    </div>

                    {msg.recommendations && msg.recommendations.length > 0 && (
                      <div className="farrel-rec-list">
                        {msg.recommendations.map((rec) => {
                          const dish = rec.item;
                          const isAdded = Boolean(addedIds[dish.id]);
                          return (
                            <div key={dish.id} className="farrel-rec-card">
                              <img
                                src={resolveImageUrl(dish.image, DEFAULT_FOOD_PLACEHOLDER)}
                                alt={dish.name}
                                className="farrel-rec-img"
                                onError={(e) => {
                                  e.currentTarget.onerror = null;
                                  e.currentTarget.src = DEFAULT_FOOD_PLACEHOLDER;
                                }}
                              />
                              <div className="farrel-rec-body">
                                <div className="farrel-rec-top">
                                  <h3 className="farrel-rec-name">{dish.name}</h3>
                                  <span className="farrel-rec-price">{dish.price}</span>
                                </div>
                                <p className="farrel-rec-reason">{rec.reason}</p>
                                <div className="farrel-rec-actions">
                                  <span className="farrel-rec-meta">
                                    {dish.calories} kcal &bull; {dish.protein}
                                  </span>
                                  <button
                                    type="button"
                                    className={`farrel-add-btn ${isAdded ? 'added' : ''}`}
                                    onClick={() => handleAddDish(dish)}
                                  >
                                    {isAdded ? 'Added ✓' : 'Add to Cart'}
                                  </button>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {msg.promo && (
                      <div className="farrel-promo-box">
                        <div>
                          <span className="farrel-promo-code">{msg.promo.code}</span>
                          <div className="farrel-promo-title">{msg.promo.title}</div>
                        </div>
                        <button
                          type="button"
                          className={`farrel-promo-btn ${
                            appliedPromo?.code === msg.promo.code ? 'applied' : ''
                          }`}
                          onClick={() => applyPromo(msg.promo)}
                        >
                          {appliedPromo?.code === msg.promo.code ? 'Applied ✓' : 'Apply Promo'}
                        </button>
                      </div>
                    )}
                  </div>
                ))}

                {loading && (
                  <div className="farrel-bubble farrel-bubble--assistant">
                    Farrel is checking today&apos;s fresh kitchen picks...
                  </div>
                )}
              </div>

              {/* Input Bar */}
              <form className="farrel-input-form" onSubmit={handleSubmit}>
                <input
                  type="text"
                  className="farrel-input"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Craving spicy salmon, light salad..."
                  disabled={loading}
                />
                <button
                  type="submit"
                  className="farrel-send-btn"
                  disabled={loading || (!input.trim() && !flavor && !activity)}
                >
                  Ask
                </button>
              </form>
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
