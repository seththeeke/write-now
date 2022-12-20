import React from 'react';
import './../styles/LetterEditorPage.css';
import './../App.css';
import AppHeader from './../components/AppHeader';
import VerticalMenu from '../components/VerticalMenu';
import ArrowDropDownIcon from '@mui/icons-material/ArrowDropDown';

import flowOutlineStationery from "../img/flow-outline-stationery.jpeg";
import pumpkinStationary from "../img/pumpkin-stationery.jpeg";
import vintageBirds from "../img/vintage-bird-roses-stationary.jpeg";

import {userContext} from './../userContext';

var PLACEHOLDER_TEXT = "Write your letter here!"

class LetterEditorPage extends React.Component {
    constructor(props) {
        super(props);
        this.state = {
            id: "",
            title: "",
            createdDate: 1670807502,
            body: PLACEHOLDER_TEXT,
            fontFamily: "Luminari",
            stationaryId: "6543",
            sentDate: 0,
            authorization: "PUBLIC",
            lastModifiedDate: 1670807532,
            fontFamilySelectOpen: false,
            stationary: pumpkinStationary,
            autoSaveTime: 1670807532
        }

        this.updateFontFamily = this.updateFontFamily.bind(this);
        this.toggleFontFamilySelect = this.toggleFontFamilySelect.bind(this);
        this.updateText = this.updateText.bind(this);
    }

    componentDidMount() {
        let pathParams = window.location.pathname.split("/");
        let letterId = undefined;
        if (pathParams.length > 2) {
            letterId = pathParams[2];
        }
        if (letterId) {
            // load existing letter
        } else {
            // new letter edit
        }
    }

    generateFontOptions() {
        // load these from database
        let fonts = ["Luminari, fantasy", "Snell Roundhand, cursive", "Chalkduster, fantasy", "fantasy", "URW Chancery L, cursive", "Helvetica, sans-serif", "Arial, sans-serif", "Arial Black, sans-serif", "Verdana, sans-serif", "Tahoma, sans-serif", "Trebuchet MS, sans-serif", "Impact, sans-serif", "Gill Sans, sans-serif", "Times New Roman, serif", "Georgia, serif", "Palatino, serif", "Baskerville, serif", "Andalé Mono, monospace", "Courier, monospace", "Lucida, monospace", "Monaco, monospace", "Bradley Hand, cursive", "Brush Script MT, cursive", "Comic Sans MS, cursive"];
        let options = [];
        for (let i in fonts){
            let font = fonts[i];
            let key = "font-family-select-" + fonts[i];
            options.push(
                <div 
                    key={key} 
                    className="font-option" 
                    style={{ fontFamily: `${font}` }}
                    onClick={this.updateFontFamily.bind(this, font)}
                >
                    {font}
                </div>
            )
        }
        return options;
    }

    generateStationaryOptions() {
        // load these from database
        let stationaries = [pumpkinStationary, flowOutlineStationery, vintageBirds,pumpkinStationary, flowOutlineStationery, vintageBirds,pumpkinStationary, flowOutlineStationery, vintageBirds,pumpkinStationary, flowOutlineStationery, vintageBirds,pumpkinStationary, flowOutlineStationery, vintageBirds,pumpkinStationary, flowOutlineStationery, vintageBirds];
        let options = [];
        for (let i in stationaries){
            let stationary = stationaries[i];
            let key = "stationary-select-" + stationaries[i];
            let stationaryClass = "stationary-option";
            if (this.state.stationary === stationary) {
                stationaryClass = "stationary-option-selected";
            }
            options.push(
                <div key={key} className={stationaryClass} onClick={this.updateStationary.bind(this, stationary)}>
                    <img src={stationary} className="stationary-option-img" alt="stationary-select"></img>
                </div>
            )
        }
        return options;
    }

    updateFontFamily(fontFamily, event){
        this.setState({
            fontFamily: fontFamily,
            fontFamilySelectOpen: false
        });
    }

    updateStationary(stationary, event){
        this.setState({
            stationary: stationary
        });
    }

    updateText(event) {
        let keyPress = event.key;
        let textArea = document.getElementById('letterTextEditor');
        if (textArea) {
            let newText = textArea.value;
            if (keyPress === "Enter") {
                newText = newText + "\n";
            }
            if (newText.length === 0){
                this.setState({
                    body: PLACEHOLDER_TEXT
                });
            }
            this.setState({
                body: newText
            });
        }
    }

    toggleFontFamilySelect() {
        this.setState({fontFamilySelectOpen: !this.state.fontFamilySelectOpen});
    }

    render() {
        let fontOptions = this.generateFontOptions();
        let stationaryOptions = this.generateStationaryOptions();
        let autoSaveDate = new Date(this.state.autoSaveTime);
        var dateString =
            ("0" + autoSaveDate.getUTCHours()).slice(-2) + ":" +
            ("0" + autoSaveDate.getUTCMinutes()).slice(-2) + ":" +
            ("0" + autoSaveDate.getUTCSeconds()).slice(-2) + " " +
            ("0" + (autoSaveDate.getUTCMonth()+1)).slice(-2) + "/" +
            ("0" + autoSaveDate.getUTCDate()).slice(-2) + "/" +
            autoSaveDate.getUTCFullYear();
        return (
            <div>
                <AppHeader></AppHeader>
                <div className="letter-view-container">
                    <VerticalMenu></VerticalMenu>
                    <div className="letter-editor">
                        <div className="text-editor-container">
                            <textarea 
                                id="letterTextEditor" 
                                className="letter-editor-textarea" 
                                onKeyUp={this.updateText} 
                                placeholder={PLACEHOLDER_TEXT}>
                            </textarea> 
                        </div>
                        <div className="text-editor-preview-container">
                            <div className="preview-background" style={{ backgroundImage: `url(${this.state.stationary})` }}>
                                <div className="preview-content" style={{ fontFamily: `${this.state.fontFamily}` }}>
                                    {this.state.body}
                                </div>
                            </div>
                        </div>
                    </div>
                    <div className="letter-editor-toolbar">
                        <div className="toolbar-container toolbar-header">Toolbar</div>
                        <div className="toolbar-container font-toolbar-select-container">
                            <div className="toolbar-select-label">Font</div>
                            <div className="font-select">
                                <div className="font-family-select" onClick={this.toggleFontFamilySelect}>
                                    <div className="font-family-select-value" style={{ fontFamily: `${this.state.fontFamily}` }}>{this.state.fontFamily}</div>
                                    <div className="font-family-select-arrow"><ArrowDropDownIcon /></div>
                                </div>
                                <div className="font-toolbar-dropdown" hidden={!this.state.fontFamilySelectOpen}>
                                    {fontOptions}
                                </div>
                            </div>
                        </div>
                        <div className="toolbar-container stationary-toolbar-select-container">
                            <div className="toolbar-select-label">Stationary</div>
                            <div className="stationary-select">
                                {stationaryOptions}
                            </div>
                        </div>
                        <div className="toolbar-button-group">
                            <div className="toolbar-button-wrapper">
                                <button className="toolbar-button">Save</button>
                            </div>
                            <div className="toolbar-button-wrapper">
                                <button className="toolbar-button">Share</button>
                            </div>
                            <div className="auto-save-message">Autosaved at {dateString}</div>
                        </div>
                    </div>
                </div>
            </div>
        )
    }
}
LetterEditorPage.contextType = userContext;
export default LetterEditorPage;