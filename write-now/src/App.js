import './App.css';
import AppHeader from './components/AppHeader';
import HomePageLetterEditor from './components/HomePageLetterEditor';
import HowItWorksSection from './components/HowItWorksSection';
import AppFooter from './components/AppFooter';

function App() {
  return (
    <div className="App">
      <AppHeader></AppHeader>
      <HomePageLetterEditor></HomePageLetterEditor>
      <HowItWorksSection></HowItWorksSection>
      <AppFooter></AppFooter>
    </div>
  );
}

export default App;
