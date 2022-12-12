import React from 'react';
import './../styles/HomePageHeader.css';
import './../App.css';
import Modal from '@material-ui/core/Modal';
import Backdrop from '@material-ui/core/Backdrop';
import Fade from '@material-ui/core/Fade';
import appLogo from "../img/WriteNow-logos.jpeg";
import { Auth } from 'aws-amplify';
import { Link } from "react-router-dom";

import {userContext} from './../userContext';

class HomePageHeader extends React.Component {
    constructor(props){
        super(props);

        this.state = {
            loginModalOpen: false,
            showSignIn: true,
            userDetails: "",
            isCodeVerificationFlow: false,
            validEmailForSignup: true,
            newUserVerification: false
        }

        this.signup = this.signup.bind(this);
        this.verifySignup = this.verifySignup.bind(this);
        this.toggleLoginModal = this.toggleLoginModal.bind(this);
        this.openLoginModal = this.openLoginModal.bind(this);
        this.closeLoginModal = this.closeLoginModal.bind(this);
        this.showSignIn = this.showSignIn.bind(this);
        this.showSignUp = this.showSignUp.bind(this);
        this.validateSignupEmail = this.validateSignupEmail.bind(this);
        this.validatePasswords = this.validatePasswords.bind(this);
        this.createValidationMap = this.createValidationMap.bind(this);
    }

    async signup(){
        let validationMap = this.createValidationMap();
        let passedValidation = true;
        for (let i in validationMap) {
            if (!validationMap[i].valid) {
                passedValidation = false;
            }
        }
        if (passedValidation) {
            let email = document.getElementById("emailSignupInput").value;
            let nameReplace = email.replace(/@.*$/,"");
            let username = nameReplace!==email ? nameReplace : null;
            let password = document.getElementById("setUpPasswordInput").value;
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
                this.setState({isCodeVerificationFlow: true});
            } catch (error) {
                console.log('error signing up:', error);
            }
        }
    }

    async verifySignup(){
        let email = document.getElementById("emailSignupInput").value;
        let nameReplace = email.replace(/@.*$/,"");
        let username = nameReplace!==email ? nameReplace : null;
        let code = document.getElementById("verificationCodeInput").value;
        try {
            await Auth.confirmSignUp(username, code);
            this.setState({
                showSignIn: true,
                isCodeVerificationFlow: false,
                newUserVerification: true
            })
        } catch (error) {
            console.log('error confirming sign up', error);
        }
    }

    componentDidMount() {
        console.log("Component Did Mount");
        console.log(this.context);
    }

    componentDidUpdate(props) {
        console.log("Component Did Update");
        if (this.state.userDetails !== this.context.user) {
            // user has signed in, set the user and then close login modal
            this.setState({
                loginModalOpen: false,
                showSignIn: true,
                userDetails: this.context.user
            });
            document.getElementById("linkToProfilePage").click();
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
        if (this.state.showSignIn === false) {
            document.getElementById("signinDiv").classList.add("sign-in-selected");
            document.getElementById("signupDiv").classList.remove("sign-in-selected");
            this.setState({showSignIn: true});
        }
    }

    showSignUp() {
        if (this.state.showSignIn) {
            document.getElementById("signinDiv").classList.remove("sign-in-selected");
            document.getElementById("signupDiv").classList.add("sign-in-selected");
            this.setState({showSignIn: false});
        }
    }

    validateSignupEmail() {
        let email = document.getElementById("emailSignupInput").value;
        let result = email.match(
            /^(([^<>()[\]\\.,;:\s@\"]+(\.[^<>()[\]\\.,;:\s@\"]+)*)|(\".+\"))@((\[[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\])|(([a-zA-Z\-0-9]+\.)+[a-zA-Z]{2,}))$/
        );
        this.setState({validEmailForSignup:(result) ? true : false});
    }

    validatePasswords() {
        let validationMap = this.createValidationMap();
        for (let i in validationMap) {
            let entry = validationMap[i];
            let element = document.getElementById(entry.elementId);
            if (entry.valid) {
                if (element.classList.contains("criteria-not-met")){
                    document.getElementById(entry.elementId).classList.remove("criteria-not-met");
                }
            } else {
                if (!element.classList.contains("criteria-not-met")) {
                    document.getElementById(entry.elementId).classList.add("criteria-not-met");
                }
            }
        }
    }

    createValidationMap() {
        let password = document.getElementById("setUpPasswordInput").value;
        let confirmationPassword = document.getElementById("confirmPasswordInput").value;
        return {
            length: {
                valid: password.length >= 8,
                elementId: "passwordLengthCriteria"
            },
            upperCase: {
                valid: /[A-Z]/.test(password),
                elementId: "upperCaseCharacterCriteria"
            },
            lowerCase: {
                valid: /[a-z]/.test(password),
                elementId: "lowerCaseCharacterCriteria"
            },
            specialCharacters: {
                valid: /[`!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?~]/.test(password),
                elementId: "specialCharacterCriteria"
            },
            passwordMatch: {
                valid: password === confirmationPassword,
                elementId: "passwordMatchingCriteria"
            },
            numberMatch: {
                valid: /[0-9]/.test(password),
                elementId: "numberCriteria"
            }
        }
    }

    render() {
        return (
            <div className="home-page-header">
                <div className="menu-button-container">
                    <button className="menu-button"><a href="#top">Home</a></button>
                </div>
                <div className="menu-button-container">
                    <button className="menu-button"><a href="#howItWorksSection">How it Works</a></button>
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
                                            <div id="signinDiv" className="sign-in-header sign-in-selected" onClick={this.showSignIn}>
                                                Sign In
                                            </div>
                                            <div id="signupDiv" className="sign-in-header sign-up-header" onClick={this.showSignUp}>
                                                Create an Account
                                            </div>
                                        </div>
                                        <div className="signin-wrapper" hidden={!this.state.showSignIn}>
                                            <div hidden={!this.state.newUserVerification}>
                                                You have successfully registered your account, now signin to enter!
                                            </div>
                                            <div className="input-container">
                                                <input className="login-input" id="emailInput" type="text" placeholder="Email"></input>
                                            </div>
                                            <div className="input-container">
                                                <input className="login-input" id="passwordInput" type="password" placeholder="Password"></input>
                                            </div>
                                            <div className="login-button-wrapper">
                                                <button className="login-button" onClick={loginUser}>Sign In</button>
                                            </div>
                                        </div>
                                        <div className="signin-wrapper"  hidden={this.state.showSignIn}>
                                            <div hidden={this.state.isCodeVerificationFlow}>
                                                <div className="input-container">
                                                    <input className="login-input" id="emailSignupInput" type="text" placeholder="Email" onBlur={this.validateSignupEmail}></input>
                                                    <div className="criteria-not-met" hidden={this.state.validEmailForSignup}>Invalid, please use a valid email address, e.g. myname@gmail.com</div>
                                                </div>
                                                <div className="input-container">
                                                    <input className="login-input" id="setUpPasswordInput" type="password" placeholder="Password" onKeyUp={this.validatePasswords}></input>
                                                </div>
                                                <div className="input-container">
                                                    <input className="login-input" id="confirmPasswordInput" type="password" placeholder="Confirm Password" onKeyUp={this.validatePasswords}></input>
                                                </div>
                                                <div className="password-requirements-wrapper">
                                                    <div className="password-requirements-container">
                                                        <div className="password-requirements-header">Password Requirements</div>
                                                        <div id="passwordLengthCriteria" className="password-requirement-checklist criteria-not-met">At least 8 characters</div>
                                                        <div id="upperCaseCharacterCriteria" className="password-requirement-checklist criteria-not-met">At least 1 upper case character</div>
                                                        <div id="lowerCaseCharacterCriteria" className="password-requirement-checklist criteria-not-met">At least 1 lower case character</div>
                                                        <div id="numberCriteria" className="password-requirement-checklist criteria-not-met">At least 1 number</div>
                                                        <div id="specialCharacterCriteria" className="password-requirement-checklist criteria-not-met">At least 1 special character</div>
                                                        <div id="passwordMatchingCriteria" className="password-requirement-checklist criteria-not-met">Passwords matching</div>
                                                    </div>
                                                </div>
                                                <div className="login-button-wrapper">
                                                    <button className="login-button" onClick={this.signup}>Sign Up</button>
                                                </div>
                                            </div>
                                            <div hidden={!this.state.isCodeVerificationFlow}>
                                                <div>
                                                    You should receive an email verification code, please enter it below to confirm your address
                                                </div>
                                                <div className="input-container">
                                                    <input className="login-input" id="verificationCodeInput" type="text" placeholder="Verification Code"></input>
                                                </div>
                                                <div className="login-button-wrapper">
                                                    <button className="login-button" onClick={this.verifySignup}>Verify  Account</button>
                                                </div>
                                            </div>
                                        </div>
                                        {/* I use this Link as a hack to navigate to the profile upon successful signin */}
                                        <Link id="linkToProfilePage" to="/profile"></Link>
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
HomePageHeader.contextType = userContext;
export default HomePageHeader;