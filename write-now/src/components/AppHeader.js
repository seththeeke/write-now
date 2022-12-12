import React from 'react';
import './../styles/AppHeader.css';
import './../App.css';
import appLogo from "../img/WriteNow-logos.jpeg";
import { Auth } from 'aws-amplify';
import { Link } from "react-router-dom";
import Paper from '@mui/material/Paper';
import Popper from '@mui/material/Popper';
import MenuItem from '@mui/material/MenuItem';
import MenuList from '@mui/material/MenuList';
import Stack from '@mui/material/Stack';

import {userContext} from './../userContext';

class AppHeader extends React.Component {
    constructor(props){
        super(props);
        this.state = {
            dropdownOpen: false
        }

        this.toggleAccountDropdown = this.toggleAccountDropdown.bind(this);
    }

    componentDidMount() {
        console.log("Component Did Mount App Header");
        console.log(this.context);
    }

    componentDidUpdate(props) {
        console.log("Component Did Update App Header");
        console.log(this.context);
    }

    toggleAccountDropdown() {
        this.setState({dropdownOpen: !this.state.dropdownOpen});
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
                            <div className="account-container" onClick={this.toggleAccountDropdown}>
                                <div className="profile-avatar">
                                    ST
                                </div>
                                <div className="account-dropdown-menu" hidden={!this.state.dropdownOpen}>
                                    <div className="account-dropdown-menu-item">My Account</div>
                                    <div className="account-dropdown-menu-item" onClick={logoutUser}>Sign Out</div>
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