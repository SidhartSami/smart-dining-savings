import KarachiExplorer from './karachi/explorer.jsx';
import './karachi/explorer.css';
import { today } from '../src/display.js';
import { packMapCatalog } from '../src/map-catalog.js';

const catalog = packMapCatalog();
const allowedTabs = ['feed', 'map', 'places', 'offers', 'chat', 'cards', 'onboarding'];

export default async function Home({ searchParams }) {
  const { tab } = await searchParams;
  const startTab = allowedTabs.includes(tab) ? tab : 'feed';
  return <KarachiExplorer key={startTab} catalog={catalog} date={today()} startTab={startTab} />;
}
