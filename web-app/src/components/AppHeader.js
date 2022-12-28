import React from 'react';
import './../styles/AppHeader.css';
import './../App.css';
import appLogo from "../img/WriteNow-logos.jpeg";
import { Navigate, Link } from "react-router-dom";
import NoteAddIcon from '@mui/icons-material/NoteAdd';
import Tooltip from '@mui/material/Tooltip';
import LockOpenIcon from '@mui/icons-material/LockOpen';

import {userContext} from './../userContext';

class AppHeader extends React.Component {
    constructor(props){
        super(props);
    }

    componentDidMount() {
    }

    componentDidUpdate(props) {
    }

    render() {
        if (this.context.user.length === 0){
            return (
                <Navigate to="/" />
            );
        }
        return (
            <userContext.Consumer>
                {({user}) => {
                    return (
                        <div className="app-header">
                            <div className="app-logo-container">
                                <img src={appLogo} className="app-logo" alt="app-logo"></img>
                            </div>
                            <div className="horizontal-menu-icon-button flex-align-right">
                                <div>
                                    <Tooltip title="Unlock a Letter">
                                        <LockOpenIcon sx={{ fontSize: 30 }}/>
                                    </Tooltip>
                                </div>
                            </div>
                            <div className="horizontal-menu-icon-button" onClick={this.props.resetLetterEditor}>
                                <Link to="/edit">
                                    <div>
                                        <Tooltip title="Create New Letter">
                                            <NoteAddIcon sx={{ fontSize: 30 }}/>
                                        </Tooltip>
                                    </div>
                                </Link>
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