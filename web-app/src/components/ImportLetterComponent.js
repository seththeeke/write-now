import React from 'react';
import './../styles/ImportLetterComponent.css';
import './../App.css';
import CircularProgress from '@mui/material/CircularProgress';
import { Navigate } from "react-router-dom";

import {userContext} from './../userContext';

class ImportLetterComponent extends React.Component {
    constructor(props){
        super(props);
        this.state = {
            isLoading: false,
            showErrorMessage: false,
            redirectId: undefined,
            fileToUpload: undefined
        }

        this.importLetter = this.importLetter.bind(this);
    }

    componentDidMount() {
        if (this.context.documentsService) {
            this.documentsService = this.context.documentsService;
        }
    }

    importLetter() {
        this.setState({isLoading: true});
        let letterTitle = document.getElementById("letterTitleInput").value;
        let letterFrom = document.getElementById("fromInput").value;
        let letterFileTitle = document.getElementById("fileInput").value;
        let fileBase64 = '';
        this.getBase64(this.state.fileToUpload, function(result){
            fileBase64 = result;
            this.documentsService.importLetter(letterTitle, letterFrom, letterFileTitle, this.state.fileToUpload, fileBase64).then(
                function(response){
                    console.log(response);
                    // let letter = response.data.Item;
                    // this.setState({
                    //     isLoading: false,
                    //     redirectId: letter.id.S,
                    //     showErrorMessage: false
                    // });
                }.bind(this),
                function(error){
                    this.setState({
                        showErrorMessage: true,
                        isLoading: false
                    });
                }.bind(this)
            );
        }.bind(this));

        // this.documentsService.importLetter(letterTitle, letterFrom, letterFileTitle, this.state.fileToUpload).then(
        //     function(response){
        //         let letter = response.data.Item;
        //         this.setState({
        //             isLoading: false,
        //             redirectId: letter.id.S,
        //             showErrorMessage: false
        //         });
        //     }.bind(this),
        //     function(error){
        //         this.setState({
        //             showErrorMessage: true,
        //             isLoading: false
        //         });
        //     }.bind(this)
        // );
    }

    getBase64(file, cb) {
        let reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = function () {
            cb(reader.result)
        };
        reader.onerror = function (error) {
            console.log('Error: ', error);
        };
    }

    render() {
        if (this.state.redirectId){
            let urlRedirect = "/letters/" + this.state.redirectId;
            return (
                <Navigate to={urlRedirect} />
            );
        }
        return (
            <div className="import-letter-component">
                <div className="modal-component-title">
                    Import a Letter
                </div>
                <div className="modal-body-container">
                    <div className="modal-component-sub-text">
                        Add a photo of your letter from your shoebox, and we'll import it as a WriteNow Letter. We'll keep the original image as well so you don't lose it!
                    </div>
                    <div className="input-container">
                        <input className="login-input" id="letterTitleInput" type="text" placeholder="Enter Letter Title"></input>
                    </div>
                    <div className="input-container">
                        <input className="login-input" id="fromInput" type="text" placeholder="Enter Who Sent You This"></input>
                    </div>
                    <div className="primary-input-container">
                        <input id="fileInput" type="file" onChange={e => {
                                    this.setState({
                                        fileToUpload: e.target.files[0]
                                    });
                                }}
                        ></input>
                    </div>
                </div>
                <div hidden={!this.state.showErrorMessage} className="modal-message-wrapper">
                    <div className="modal-message failure">
                        Importing your letter failed, please try again later :/
                    </div>
                </div>
                <div className="modal-button-container">
                    <div className="primary-button-container">
                        <button className="primary-button" onClick={this.importLetter}>Import</button>
                    </div>
                    <div className="loading-spinner-container" hidden={!this.state.isLoading}>
                        <CircularProgress />
                    </div>
                </div>
            </div>
        );
    }
}
ImportLetterComponent.contextType = userContext;
export default ImportLetterComponent;