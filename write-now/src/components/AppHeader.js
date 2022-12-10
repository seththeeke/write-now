import './../styles/AppHeader.css';
import './../App.css';
import appLogo from "../img/WriteNow-logos.jpeg";

function AppHeader() {
  return (
    <div className="app-header">
        <div className="menu-button-container">
            <button className="menu-button">Home</button>
        </div>
        <div className="menu-button-container">
            <button className="menu-button">How it Works</button>
        </div>
        <div className="app-logo-container">
            <img src={appLogo} className="app-logo" alt="app-logo"></img>
        </div>
        <div className="menu-button-container">
            <button className="menu-button">Contact Us</button>
        </div>
        <div className="menu-button-container">
            <button className="menu-button">Login</button>
        </div>
    </div>
  );
}

export default AppHeader;
