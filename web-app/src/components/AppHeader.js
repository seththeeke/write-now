import React from 'react';
import './../styles/AppHeader.css';
import './../App.css';
import appLogo from "../img/WriteNow-logos.jpeg";
import { Navigate } from "react-router-dom";
import NoteAddIcon from '@mui/icons-material/NoteAdd';

import {userContext} from './../userContext';

class AppHeader extends React.Component {
    constructor(props){
        super(props);
    }

    componentDidMount() {
        // console.log(this.context);
    }

    componentDidUpdate(props) {
        // console.log(this.context);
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
                    return (
                        <div className="app-header">
                            <div className="app-logo-container">
                                <img src={appLogo} className="app-logo" alt="app-logo"></img>
                            </div>
                            <div className="horizontal-menu-icon-button">
                                <NoteAddIcon sx={{ fontSize: 30 }}/>
                            </div>
                            <div className="account-container">
                                <div className="profile-avatar">
                                    {user[0][0].idToken.payload["cognito:username"]}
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