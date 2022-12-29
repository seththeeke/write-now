import React from 'react';
import './../styles/AppHeader.css';
import './../App.css';
import appLogo from "../img/WriteNow-logos.jpeg";
import { Navigate, Link } from "react-router-dom";
import NoteAddIcon from '@mui/icons-material/NoteAdd';
import Tooltip from '@mui/material/Tooltip';
import LockOpenIcon from '@mui/icons-material/LockOpen';
import Modal from '@material-ui/core/Modal';
import Backdrop from '@material-ui/core/Backdrop';
import Fade from '@material-ui/core/Fade';
import UnlockLetterComponent from './UnlockLetterComponent';

import {userContext} from './../userContext';

class AppHeader extends React.Component {
    constructor(props){
        super(props);
        this.state = {
            unlockLetterModalOpen: false
        }

        this.openUnlockLetterModal = this.openUnlockLetterModal.bind(this);
        this.closeModal = this.closeModal.bind(this);
    }

    openUnlockLetterModal() {
        this.setState({
            unlockLetterModalOpen: true
        });
    }

    closeModal() {
        this.setState({
            unlockLetterModalOpen: false
        });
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
                            <div className="horizontal-menu-icon-button flex-align-right" onClick={this.openUnlockLetterModal}>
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
                                <Link to="/account">
                                    <div className="profile-avatar">
                                        {user[0][0].idToken.payload["cognito:username"]}
                                    </div>
                                </Link>
                            </div>
                            <Modal
                                aria-labelledby="transition-modal-title"
                                aria-describedby="transition-modal-description"
                                open={this.state.unlockLetterModalOpen}
                                onClose={this.closeModal}
                                closeAfterTransition
                                BackdropComponent={Backdrop}
                                BackdropProps={{
                                    timeout: 500,
                                }}
                            >
                                <Fade in={this.state.unlockLetterModalOpen}>
                                    <div className="login-modal-wrapper">
                                        <UnlockLetterComponent></UnlockLetterComponent>
                                    </div>
                                </Fade>
                            </Modal>
                        </div>
                    );
                }}
            </userContext.Consumer>
        );
    }
}
AppHeader.contextType = userContext;
export default AppHeader;