import React from 'react';
import './../styles/AppHeader.css';
import './../App.css';
import appLogo from "../img/WriteNow-logos.jpeg";
import { Auth } from 'aws-amplify';
import { Link } from "react-router-dom";

import {userContext} from './../userContext';

class AppHeader extends React.Component {
    constructor(props){
        super(props);
    }

    componentDidMount() {
        console.log("Component Did Mount App Header");
        console.log(this.context);
    }

    componentDidUpdate(props) {
        console.log("Component Did Update App Header");
        console.log(this.context);
    }

    render() {
        return (
            <userContext.Consumer>
                {({user, logoutUser, loginUser}) => {
                    return (
                        <div className="app-header">
                            <div className="app-logo-container">
                                <img src={appLogo} className="app-logo" alt="app-logo"></img>
                            </div>
                            <div className="menu-button-container">
                                <Link to="/profile/letters">
                                    <button className="menu-button">Letters</button>
                                </Link>
                            </div>
                            <div className="menu-button-container">
                                <Link to="/profile/reminders">
                                    <button className="menu-button">Reminders</button>
                                </Link>
                            </div>
                            <div className="menu-button-container">
                                <Link to="/profile/store">
                                    <button className="menu-button">Store</button>
                                </Link>
                            </div>
                            <div className="account-container">
                                <div className="profile-avatar">
                                    ST
                                </div>
                            </div>
                        </div>
                    );
                }}
            </userContext.Consumer>
        );
    }
}
AppHeader.contextType = userContext;
export default AppHeader;