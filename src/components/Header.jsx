import { useSite } from '../contexts/SiteContext';
import { useTheme } from './ThemeScope';
import { pickupText, saleDate } from '../lib/sale';
import '../styles/shop.css';

export default function Header({ sale, ordering }) {
  const { site } = useSite();
  const { headerCopy } = useTheme();
  const title = sale?.title || headerCopy.heading;
  const season = title.match(/^(Spring|Summer|Fall|Winter) [0-9]{4} /i)?.[0];
  return (
    <header className="market-header">
      <div className="market-width">
        {site?.logo_url && <img src={site.logo_url} alt={site.name} />}
        <div className="market-kicker">
          <svg aria-hidden="true" width="23" height="23" viewBox="0 0 24 24" fill="currentColor">
            <path d="M11 23Q12 12 4 6Q2 4 1 1Q11 1 12 12Q14 3 23 3Q21 13 13 14L13 23Z"/>
          </svg>
          {headerCopy.kicker || site?.name}{season && ' · ' + season.trim()}
        </div>
        <h1>{season ? title.slice(season.length) : title}</h1>
        {sale ? <>
          <div>{ordering
            ? <>{sale.checkout_mode === 'stripe' && 'Cards online · '}Order by {saleDate(sale.order_closes_at, sale.sale_timezone)}.</>
            : sale.status === 'preview' ? 'Orders open ' + saleDate(sale.order_opens_at, sale.sale_timezone) + '.'
              : 'Browsing only. Ordering is closed.'}</div>
          <div>{pickupText(sale)}</div>
        </> : headerCopy.subheading}
      </div>
    </header>
  );
}
