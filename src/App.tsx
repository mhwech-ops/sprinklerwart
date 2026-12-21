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

export default function App() {
  const route = useRoute();
  const detail = route.match(/^\/verlauf\/(\d+)$/);
  if (detail) return <CheckDetail id={Number(detail[1])} />;
  switch (route) {
    case '/woche':
      return <Weekly />;
    case '/monat':
      return <Monthly />;
    case '/verlauf':
      return <History />;
    case '/lager':
      return <Lager />;
    case '/regeln':
      return <Rules />;
    case '/hilfe':
      return <Help />;
    case '/einstellungen':
      return <SettingsPage />;
    default:
      return <Home />;
  }
}
