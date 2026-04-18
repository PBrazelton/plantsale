import { useState, useMemo } from 'react';
import Header from '../components/Header';
import SearchBar from '../components/SearchBar';
import FilterBar from '../components/FilterBar';
import PlantGrid from '../components/PlantGrid';
import CartBar from '../components/CartBar';
import { useCart } from '../hooks/useCart';
import { usePlants } from '../hooks/usePlants';
import { fonts, colors, size } from '../lib/tokens';

const kraftDot = `url("data:image/svg+xml,%3Csvg width='6' height='6' viewBox='0 0 6 6' xmlns='http://www.w3.org/2000/svg'%3E%3Ccircle cx='1' cy='1' r='0.6' fill='%23C4B896' fill-opacity='0.3'/%3E%3C/svg%3E")`;

const DEFAULT_FILTERS = {
  sun: [],
  soil: [],
  bloom: [],
  height: [],
  color: [],
  pollinator: false,
  jumbo: false,
};

export default function Shop() {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All Plants');
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const { cart, cartCount, addToCart } = useCart();
  const { plants, allPlants, loading } = usePlants(search, category, filters);

  const activeFilterCount = useMemo(
    () =>
      (category !== 'All Plants' ? 1 : 0) +
      filters.sun.length +
      filters.soil.length +
      filters.bloom.length +
      filters.height.length +
      filters.color.length +
      (filters.pollinator ? 1 : 0) +
      (filters.jumbo ? 1 : 0),
    [category, filters],
  );

  return (
    <div
      style={{
        fontFamily: fonts.body,
        background: colors.kraft,
        minHeight: '100vh',
        paddingBottom: cartCount > 0 ? 90 : 20,
        backgroundImage: kraftDot,
        backgroundSize: '12px 12px',
      }}
    >
      <Header />
      <SearchBar value={search} onChange={setSearch} />
      <FilterBar
        category={category}
        onCategoryChange={setCategory}
        filters={filters}
        onFiltersChange={setFilters}
      />

      <div
        style={{
          padding: '6px 20px 14px',
          fontFamily: fonts.body,
          fontSize: size.fontBase,
          color: colors.textLight,
        }}
      >
        {loading
          ? 'Loading plants...'
          : `${plants.length} plant${plants.length !== 1 ? 's' : ''}${category !== 'All Plants' ? ` in ${category}` : ''}${search ? ` matching "${search}"` : ''}${activeFilterCount > 0 ? ` \u00B7 ${activeFilterCount} filter${activeFilterCount !== 1 ? 's' : ''}` : ''}`}
      </div>

      <PlantGrid plants={plants} cart={cart} onAdd={addToCart} catalog={allPlants} />

      {plants.length === 0 && !loading && (
        <div
          style={{
            textAlign: 'center',
            padding: '60px 20px',
            fontFamily: fonts.body,
            fontSize: size.fontLg,
            color: colors.textLight,
          }}
        >
          No plants match — try a different search!
        </div>
      )}

      <CartBar catalog={allPlants} />
    </div>
  );
}
