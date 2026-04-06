import { useState } from 'react';
import Header from '../components/Header';
import SearchBar from '../components/SearchBar';
import CategoryPills from '../components/CategoryPills';
import PlantGrid from '../components/PlantGrid';
import CartBar from '../components/CartBar';
import { useCart } from '../hooks/useCart';
import { usePlants } from '../hooks/usePlants';

const kraftDot = `url("data:image/svg+xml,%3Csvg width='6' height='6' viewBox='0 0 6 6' xmlns='http://www.w3.org/2000/svg'%3E%3Ccircle cx='1' cy='1' r='0.6' fill='%23C4B896' fill-opacity='0.3'/%3E%3C/svg%3E")`;

export default function Shop() {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All Plants');
  const { cart, cartCount, addToCart } = useCart();
  const { plants, loading } = usePlants(search, category);

  return (
    <div
      style={{
        fontFamily: "'Crimson Pro', serif",
        background: '#D8CCAF',
        minHeight: '100vh',
        paddingBottom: cartCount > 0 ? 90 : 20,
        backgroundImage: kraftDot,
        backgroundSize: '12px 12px',
      }}
    >
      <Header />
      <SearchBar value={search} onChange={setSearch} />
      <CategoryPills active={category} onSelect={setCategory} />

      {/* Count */}
      <div
        style={{
          padding: '6px 20px 14px',
          fontFamily: "'Crimson Pro', serif",
          fontSize: 15,
          fontStyle: 'italic',
          color: '#8B7D6B',
        }}
      >
        {loading
          ? 'Loading plants...'
          : `${plants.length} plant${plants.length !== 1 ? 's' : ''}${category !== 'All Plants' ? ` in ${category}` : ''}${search ? ` matching "${search}"` : ''}`}
      </div>

      <PlantGrid plants={plants} cart={cart} onAdd={addToCart} />

      {plants.length === 0 && !loading && (
        <div
          style={{
            textAlign: 'center',
            padding: '60px 20px',
            fontFamily: "'Amatic SC', cursive",
            fontSize: 28,
            color: '#8B7D6B',
          }}
        >
          No plants match — try a different search!
        </div>
      )}

      <CartBar />
    </div>
  );
}
