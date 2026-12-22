import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { SelectionProvider } from '../src/components/SelectionContext/SelectionContext';
import Landing from './pages/Landing/Landing';
import ColorPicker from './pages/ColorPicker/ColorPicker';
import Home from './pages/Home/Home';

const App = () => {
  return (
    <SelectionProvider>
      <Router>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/landing" element={<Landing />} />
          <Route path="/pick" element={<ColorPicker />} />
          <Route path="/home" element={<Home />} />
        </Routes>
      </Router>
    </SelectionProvider>
  );
};

export default App;