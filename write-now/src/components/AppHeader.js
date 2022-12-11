import React from 'react';
import './../styles/AppHeader.css';
import './../App.css';
import Modal from '@material-ui/core/Modal';
import Backdrop from '@material-ui/core/Backdrop';
import Fade from '@material-ui/core/Fade';
import appLogo from "../img/WriteNow-logos.jpeg";
import { Auth } from 'aws-amplify';

import {userContext} from './../userContext';

class AppHeader extends React.Component {
    constructor(props){
        super(props);

        this.state = {
            loginModalOpen: false,
            showSignIn: true,
            userDetails: ""
        }

        this.signup = this.signup.bind(this);
        this.verifySignup = this.verifySignup.bind(this);
        this.toggleLoginModal = this.toggleLoginModal.bind(this);
        this.openLoginModal = this.openLoginModal.bind(this);
        this.closeLoginModal = this.closeLoginModal.bind(this);
        this.showSignIn = this.showSignIn.bind(this);
        this.showSignUp = this.showSignUp.bind(this);
    }

    async signup(){
        let email = document.getElementById("emailInput").value;
        let nameReplace = email.replace(/@.*$/,"");
        let username = nameReplace!==email ? nameReplace : null;
        let password = document.getElementById("passwordInput").value;
        try {
            const { user } = await Auth.signUp({
                username,
                password,
                attributes: {
                    email,
                },
                autoSignIn: {
                    enabled: true,
                }
            });
            console.log(user);
        } catch (error) {
            console.log('error signing up:', error);
        }
    }

    async verifySignup(){
        let email = document.getElementById("emailInput").value;
        let nameReplace = email.replace(/@.*$/,"");
        let username = nameReplace!==email ? nameReplace : null;
        let code = document.getElementById("verificationCodeInput").value;
        try {
            await Auth.confirmSignUp(username, code);
        } catch (error) {
            console.log('error confirming sign up', error);
        }
    }

    componentDidMount() {
        console.log("Component Did Mount");
        console.log(this.context);
    }

    componentDidUpdate() {
        console.log("Component Did Update");
        if (this.state.userDetails !== this.context.user) {
            // user has signed in, set the user and then close login modal
            this.setState({
                loginModalOpen: false,
                showSignIn: true,
                userDetails: this.context.user
            });
            // re-route user to loggin user page
        }
    }

    toggleLoginModal() {
        this.setState({loginModalOpen: !this.state.loginModalOpen})
    }

    openLoginModal() {
        this.setState({loginModalOpen: true});
    }

    closeLoginModal() {
        this.setState({loginModalOpen: false});
    }

    showSignIn() {
        this.setState({showSignIn: true});
    }

    showSignUp() {
        this.setState({showSignIn: false});
    }

    render() {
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
                    <button className="menu-button" onClick={this.openLoginModal}>Login</button>
                </div>
                <userContext.Consumer>
                    {({user, logoutUser, loginUser}) => {
                        return (
                            <Modal
                                aria-labelledby="transition-modal-title"
                                aria-describedby="transition-modal-description"
                                open={this.state.loginModalOpen}
                                onClose={this.closeLoginModal}
                                closeAfterTransition
                                BackdropComponent={Backdrop}
                                BackdropProps={{
                                    timeout: 500,
                                }}
                            >
                                <Fade in={this.state.loginModalOpen}>
                                    <div className="login-modal-wrapper">
                                        <div className="login-modal-header">
                                            <div className="sign-in-header" onClick={this.showSignIn}>
                                                Sign In
                                            </div>
                                            <div className="sign-in-header sign-up-header" onClick={this.showSignUp}>
                                                Create an Account
                                            </div>
                                        </div>
                                        <div className="signin-wrapper" hidden={!this.state.showSignIn}>
                                            <div className="input-container">
                                                <input className="login-input" id="emailInput" type="text" placeholder="Email"></input>
                                            </div>
                                            <div className="input-container">
                                                <input className="login-input" id="passwordInput" type="password" placeholder="Password"></input>
                                            </div>
                                            <div>
                                                <button className="login-button" onClick={loginUser}>Sign In</button>
                                            </div>
                                        </div>
                                        <div className="signin-wrapper"  hidden={this.state.showSignIn}>
                                            <div className="input-container">
                                                <input className="login-input" id="emailSignupInput" type="text" placeholder="Email"></input>
                                            </div>
                                            <div className="input-container">
                                                <input className="login-input" id="setUpPasswordInput" type="password" placeholder="Password"></input>
                                            </div>
                                            <div className="input-container">
                                                <input className="login-input" id="ConfirmPasswordInput" type="password" placeholder="Confirm Password"></input>
                                            </div>
                                            <div>
                                                <button className="login-button" onClick={this.signup}>Sign Up</button>
                                            </div>
                                            <div className="input-container">
                                                <input className="login-input" id="verificationCodeInput" type="text" placeholder="Verification Code"></input>
                                            </div>
                                            <div>
                                                <button className="login-button" onClick={this.verifySignup}>Verify  Account</button>
                                            </div>
                                        </div>
                                        <button onClick={logoutUser}>Sign Out</button>
                                        <div>{user}</div>
                                    </div>
                                </Fade>
                            </Modal>
                        );
                    }}
                </userContext.Consumer>
            </div>
        );
    }
}
AppHeader.contextType = userContext;
export default AppHeader;
