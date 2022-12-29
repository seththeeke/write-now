import React from 'react';
import './../styles/AppFooter.css';
import './../App.css';
import appLogo from "../img/WriteNow-logos_black.png";

class AppFooter extends React.Component {
    render() {
        return (<div className="app-footer-container">
                    <div className="app-logo-container">
                        <img src={appLogo} className="footer-app-logo" alt="app-logo"></img>
                    </div>
                    <div className="app-footer-menu-items">
                        <div className="app-footer-menu-text">
                            About Us
                        </div>
                        <div className="app-footer-menu-text">
                            Terms of Use
                        </div>
                    </div>
                </div>);
    }
}

export default AppFooter;
