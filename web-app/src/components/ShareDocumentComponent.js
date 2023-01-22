import React from 'react';
import './../styles/ShareDocumentComponent.css';
import './../App.css';
import LinkIcon from '@mui/icons-material/Link';
import QrCodeIcon from '@mui/icons-material/QrCode';
import KeyIcon from '@mui/icons-material/Key';
import Switch from '@mui/material/Switch';
import CircularProgress from '@mui/material/CircularProgress';
import QRCode from "react-qr-code";

import {userContext} from './../userContext';

var URL_VIEW = "URL_VIEW";
var QR_CODE_VIEW = "QR_CODE_VIEW";
var KEY_VIEW = "KEY_VIEW";
var PUBLIC_AUTH = "PUBLIC";
var PRIVATE_AUTH = "PRIVATE";
var URL_SHARE_TYPE = "URL";
var QR_CODE_SHARE_TYPE = "QR_CODE";
var SECRET_KEY_TYPE = "SECRET_KEY";
var EMAIL_PLACEHOLDER_PRIVATE = "Receiver Email Address";
var EMAIL_PLACEHOLDER_PUBLIC = "Receiver Email Address(Optional)";

class ShareDocumentComponent extends React.Component {
    constructor(props){
        super(props);
        this.state = {
            shareView: "NONE",
            letterAuthorization: this.props.letterAuthorization,
            showShareUrl: false,
            showShareQRCode: false,
            showSecretCode: false,
            isLoadingUrl: false,
            isLoadingShareOutput: false,
            validEmailForSharing: true,
            secretCode: ""
        }

        this.shareViaURL = this.shareViaURL.bind(this);
        this.copyShareURL = this.copyShareURL.bind(this);
        this.toggleLetterAuthorization = this.toggleLetterAuthorization.bind(this);
        this.generateShareUrl = this.generateShareUrl.bind(this);
        this.generateQRCode = this.generateQRCode.bind(this);
        this.allowGenerateUrl = this.allowGenerateUrl.bind(this);
        this.validateEmail = this.validateEmail.bind(this);
        this.shareViaQrCode = this.shareViaQrCode.bind(this);
        this.validateQrCodeEmail = this.validateQrCodeEmail.bind(this);
        this.shareViaSecretKey = this.shareViaSecretKey.bind(this);
        this.generateSecretKey = this.generateSecretKey.bind(this);
        this.validateSecretKeyEmail = this.validateSecretKeyEmail.bind(this);
    }

    componentDidMount() {
        this.documentsService = this.context.documentsService;
    }

    shareViaURL() {
        this.setState({
            shareView: URL_VIEW
        });
    }

    shareViaQrCode() {
        this.setState({
            shareView: QR_CODE_VIEW
        });
    }

    shareViaSecretKey() {
        this.setState({
            shareView: KEY_VIEW
        });
    }

    copyShareURL() {
        let url = document.getElementById("shareUrlInput");
        url.select();
        url.setSelectionRange(0, 99999); // For mobile devices
        navigator.clipboard.writeText(url.value);
    }

    toggleLetterAuthorization() {
        this.setState({
            letterAuthorization: this.state.letterAuthorization === PRIVATE_AUTH ? PUBLIC_AUTH : PRIVATE_AUTH
        });
    }

    generateShareUrl() {
        if (!this.allowGenerateUrl("receiverEmailAddress")) {
            return;
        }
        this.setState({
            isLoadingUrl: true
        });
        let receiverEmail = document.getElementById("receiverEmailAddress").value;
        this.documentsService.shareLetter(this.props.letterId, this.state.letterAuthorization, URL_SHARE_TYPE, receiverEmail).then(function(response){
            let url = document.getElementById("shareUrlInput");
            let urlPath = "/letters/";
            if (this.state.letterAuthorization === PUBLIC_AUTH) {
                urlPath = "/share/";
            }
            url.value = window.location.origin + urlPath + this.props.letterId;
            this.setState({
                showShareUrl: true,
                isLoadingUrl: false
            });
        }.bind(this),
        function(error){
            console.log(error);
        }.bind(this));
    }

    generateQRCode() {
        if (!this.allowGenerateUrl("receiverEmailAddressQrCode")) {
            return;
        }
        this.setState({
            isLoadingShareOutput: true
        });
        let receiverEmail = document.getElementById("receiverEmailAddressQrCode").value;
        this.documentsService.shareLetter(this.props.letterId, this.state.letterAuthorization, QR_CODE_SHARE_TYPE, receiverEmail).then(function(response){
            let urlPath = "/letters/";
            if (this.state.letterAuthorization === PUBLIC_AUTH) {
                urlPath = "/share/";
            }
            let qrCodeValue = window.location.origin + urlPath + this.props.letterId;
            this.setState({
                showShareQRCode: true,
                isLoadingShareOutput: false,
                qrCodeValue: qrCodeValue
            });
        }.bind(this),
        function(error){
            console.log(error);
        }.bind(this));
    }

    generateSecretKey() {
        if (!this.allowGenerateUrl("receiverEmailAddressSecretKey")) {
            return;
        }
        this.setState({
            isLoadingShareOutput: true
        });
        let receiverEmail = document.getElementById("receiverEmailAddressSecretKey").value;
        this.documentsService.shareLetter(this.props.letterId, this.state.letterAuthorization, SECRET_KEY_TYPE, receiverEmail).then(function(response){
            this.setState({
                showSecretCode: true,
                isLoadingShareOutput: false,
                secretCode: response.data.Item.letterCode.S
            });
        }.bind(this),
        function(error){
            console.log(error);
        }.bind(this));
    }

    allowGenerateUrl(emailAddressInputId) {
        if ([URL_VIEW, QR_CODE_VIEW].includes(this.state.shareView) && this.state.letterAuthorization === PUBLIC_AUTH) {
            return true;
        } else {
            let receiverEmailAddress = document.getElementById(emailAddressInputId);
            return receiverEmailAddress && receiverEmailAddress.value && receiverEmailAddress.value.length > 0;
        }
    }

    validateEmail() {
        let email = document.getElementById("receiverEmailAddress").value;
        if (email) {
            let isValidEmail = this.isValidEmail(email);
            this.setState({validEmailForSharing:(isValidEmail) ? true : false});
        }
    }

    validateQrCodeEmail() {
        let email = document.getElementById("receiverEmailAddressQrCode").value;
        if (email) {
            let isValidEmail = this.isValidEmail(email);
            this.setState({validEmailForSharing:(isValidEmail) ? true : false});
        }
    }

    validateSecretKeyEmail() {
        let email = document.getElementById("receiverEmailAddressSecretKey").value;
        if (email) {
            let isValidEmail = this.isValidEmail(email);
            this.setState({validEmailForSharing:(isValidEmail) ? true : false});
        }
    }

    isValidEmail(email) {
        return email.match(
            /^(([^<>()[\]\\.,;:\s@\"]+(\.[^<>()[\]\\.,;:\s@\"]+)*)|(\".+\"))@((\[[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\])|(([a-zA-Z\-0-9]+\.)+[a-zA-Z]{2,}))$/
        );
    }

    render() {
        return (
            <div className="share-document-component">
                <div className="modal-component-title">
                    Share Letter
                </div>
                <div className="modal-component-body">
                    Select how you would like to share your letter!
                </div>
                <div className="share-option" onClick={this.shareViaURL}>
                    <div className="share-option-icon">
                        <LinkIcon sx={{ fontSize: 30 }}/>
                    </div>
                    <div className="share-option-description-container">
                        <div className="share-option-title">
                            Share via URL
                        </div>
                        <div className="share-option-body">
                            Copy a URL and share when you are ready
                        </div>
                    </div>
                </div>
                <div className="share-via-url-confirmation" hidden={!(this.state.shareView === URL_VIEW)}>
                    <div className="share-letter-via-url-disclaimer">
                        <div className="share-to-user-container">
                            <div className="input-container">
                                <input id="receiverEmailAddress" className="login-input" placeholder={this.state.letterAuthorization === PRIVATE_AUTH ? EMAIL_PLACEHOLDER_PRIVATE : EMAIL_PLACEHOLDER_PUBLIC} onBlur={this.validateQrCodeEmail} value={this.props.receiver}></input>
                                <div className="criteria-not-met" hidden={this.state.validEmailForSharing}>Invalid, please use a valid email address, e.g. myname@gmail.com</div>
                            </div>
                        </div>
                        <div className="share-component-or">OR</div>
                        <div className="auth-switch-label">Enable Public Access</div>
                        <Switch checked={this.state.letterAuthorization === PUBLIC_AUTH} onClick={this.toggleLetterAuthorization}></Switch>
                        <div className="disclaimer-text">By enabling public access, your receiver will not have to login to view your letter. <b>Disclaimer</b>: This also means anyone who has your URL will be able to read your letter.</div>
                        <div className="primary-button-wrapper">
                            <button className="primary-button" onClick={this.generateShareUrl}>Generate URL</button>
                        </div>
                        <div className="loading-spinner-container" hidden={!this.state.isLoadingUrl}>
                            <CircularProgress />
                        </div>
                    </div>
                    <div className="share-url-input-container" hidden={!this.state.showShareUrl}>
                        <input id="shareUrlInput" type="text" readOnly className="share-url-input"></input>
                        <button onClick={this.copyShareURL} className="share-url-copy-button">Copy URL</button>                  
                    </div>
                </div>
                <div className="share-option" onClick={this.shareViaQrCode}>
                    <div className="share-option-icon">
                        <QrCodeIcon sx={{ fontSize: 30 }}/>
                    </div>
                    <div className="share-option-description-container">
                        <div className="share-option-title">
                            Share via QR Code
                        </div>
                        <div className="share-option-body">
                            Download a QR code that you can share when you are ready
                        </div>
                    </div>
                </div>
                <div className="share-via-url-confirmation" hidden={!(this.state.shareView === QR_CODE_VIEW)}>
                    <div className="share-letter-via-url-disclaimer">
                        <div className="share-to-user-container">
                            <div className="input-container">
                                <input id="receiverEmailAddressQrCode" className="login-input" placeholder={this.state.letterAuthorization === PRIVATE_AUTH ? EMAIL_PLACEHOLDER_PRIVATE : EMAIL_PLACEHOLDER_PUBLIC} onBlur={this.validateQrCodeEmail} value={this.props.receiver}></input>
                                <div className="criteria-not-met" hidden={this.state.validEmailForSharing}>Invalid, please use a valid email address, e.g. myname@gmail.com</div>
                            </div>
                        </div>
                        <div className="share-component-or">OR</div>
                        <div className="auth-switch-label">Enable Public Access</div>
                        <Switch checked={this.state.letterAuthorization === PUBLIC_AUTH} onClick={this.toggleLetterAuthorization}></Switch>
                        <div className="disclaimer-text">By enabling public access, your receiver will not have to login to view your letter. <b>Disclaimer</b>: This also means anyone who has your URL will be able to read your letter.</div>
                        <div className="primary-button-wrapper">
                            <button className="primary-button" onClick={this.generateQRCode}>Generate QR Code</button>
                        </div>
                        <div className="loading-spinner-container" hidden={!this.state.isLoadingShareOutput}>
                            <CircularProgress />
                        </div>
                    </div>
                    <div className="share-url-input-container" hidden={!this.state.showShareQRCode}>
                        <div style={{ background: 'white', padding: '5px' }}>
                            <QRCode
                                className="qr-code"
                                value={this.state.qrCodeValue ? this.state.qrCodeValue : "https://google.com"}
                            />
                        </div>                 
                    </div>
                </div>
                <div className="share-option" onClick={this.shareViaSecretKey}>
                    <div className="share-option-icon">
                        <KeyIcon sx={{ fontSize: 30 }}/>
                    </div>
                    <div className="share-option-description-container">
                        <div className="share-option-title">
                            Share via Secret Key
                        </div>
                        <div className="share-option-body">
                            Set or randomly generate a 6 character code you share with your receiver whenever you are ready
                        </div>
                    </div>
                </div>
                <div className="share-via-url-confirmation" hidden={!(this.state.shareView === KEY_VIEW)}>
                    <div className="share-letter-via-url-disclaimer">
                        <div className="disclaimer-text">Sharing via secret key means your receiver will have to login to unlock their letter. <b>Disclaimer</b>: If you have already set up a secret key, this will generate a new key and lock your letter again.</div>
                        <div className="share-to-user-container">
                            <div className="input-container">
                                <input id="receiverEmailAddressSecretKey" className="login-input" placeholder={EMAIL_PLACEHOLDER_PRIVATE} onBlur={this.validateSecretKeyEmail} value={this.props.receiver}></input>
                                <div className="criteria-not-met" hidden={this.state.validEmailForSharing}>Invalid, please use a valid email address, e.g. myname@gmail.com</div>
                            </div>
                        </div>
                        <div className="primary-button-wrapper">
                            <button className="primary-button" onClick={this.generateSecretKey}>Generate Secret Key</button>
                        </div>
                        <div className="loading-spinner-container" hidden={!this.state.isLoadingShareOutput}>
                            <CircularProgress />
                        </div>
                    </div>
                    <div className="share-url-input-container" hidden={!this.state.showSecretCode}>
                        <div className="secret-code-body-text">
                            Your secret code is
                        </div>
                        <div className="secret-code">
                            {this.state.secretCode}
                        </div>
                    </div>
                </div>
            </div>
        );
    }
}
ShareDocumentComponent.contextType = userContext;
export default ShareDocumentComponent;