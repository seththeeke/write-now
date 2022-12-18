import React from 'react';
import './../styles/AppHeader.css';
import './../App.css';
import appLogo from "../img/WriteNow-logos.jpeg";
import { Navigate } from "react-router-dom";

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
        // console.log(this.context);
    }

    componentDidUpdate(props) {
        // console.log(this.context);
    }

    toggleAccountDropdown() {
        this.setState({dropdownOpen: !this.state.dropdownOpen});
    }

    render() {
        if (this.context.user.length === 0){
            return (
                <Navigate to="/" />
            );
        }
        return (
            <userContext.Consumer>
                {({user, logoutUser, loginUser}) => {
                    console.log("Render");
                    console.log(user[0][0]);
                    return (
                        <div className="app-header">
                            <div className="app-logo-container">
                                <img src={appLogo} className="app-logo" alt="app-logo"></img>
                            </div>
                            <div className="account-container" onClick={this.toggleAccountDropdown}>
                                <div className="profile-avatar">
                                    {user[0][0].idToken.payload["cognito:username"]}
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