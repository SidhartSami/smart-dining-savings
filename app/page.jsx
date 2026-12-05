import KarachiExplorer from './karachi/explorer.jsx';
import './karachi/explorer.css';
import { today } from '../src/display.js';
import { assembleMapCatalog } from '../src/map-catalog.js';

const catalog = assembleMapCatalog();

export default async function Home({ searchParams }) {
  const { tab } = await searchParams;
  const startTab = ['places', 'offers', 'cards'].includes(tab) ? tab : 'map';
  return <KarachiExplorer key={startTab} catalog={catalog} date={today()} startTab={startTab} />;
}
