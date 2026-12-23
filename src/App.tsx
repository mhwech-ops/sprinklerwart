import { useRoute } from './lib/router';
import Home from './pages/Home';
import Weekly from './pages/Weekly';
import Monthly from './pages/Monthly';
import History from './pages/History';
import CheckDetail from './pages/CheckDetail';
import Lager from './pages/Lager';
import Rules from './pages/Rules';
import Help from './pages/Help';
import SettingsPage from './pages/Settings';
import CheckEdit from './pages/CheckEdit';
import Yearly from './pages/Yearly';
import Meldungen from './pages/Meldungen';
import AnlageFotosEdit from './pages/AnlageFotosEdit';
import Anlagen, { AnlageEdit } from './pages/Anlagen';

export default function App() {
  const route = useRoute();
  const edit = route.match(/^\/verlauf\/(\d+)\/bearbeiten$/);
  if (edit) return <CheckEdit key={edit[1]} id={Number(edit[1])} />;
  const detail = route.match(/^\/verlauf\/(\d+)$/);
  if (detail) return <CheckDetail id={Number(detail[1])} />;
  const fotos = route.match(/^\/anlage\/(\d+)\/fotos$/);
  if (fotos) return <AnlageFotosEdit key={fotos[1]} id={Number(fotos[1])} />;
  const anlage = route.match(/^\/anlage\/(\d+)$/);
  if (anlage) return <AnlageEdit key={anlage[1]} id={Number(anlage[1])} />;
  switch (route) {
    case '/woche':
      return <Weekly />;
    case '/monat':
      return <Monthly />;
    case '/verlauf':
      return <History />;
    case '/lager':
      return <Lager />;
    case '/jahr':
      return <Yearly />;
    case '/meldungen':
      return <Meldungen />;
    case '/regeln':
      return <Rules />;
    case '/hilfe':
      return <Help />;
    case '/anlagen':
      return <Anlagen />;
    case '/einstellungen':
      return <SettingsPage />;
    default:
      return <Home />;
  }
}
