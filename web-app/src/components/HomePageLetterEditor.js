import React from 'react';
import './../styles/HomePageLetterEditor.css';
import './../App.css';
import flowOutlineStationery from "../img/flow-outline-stationery.jpeg";
import pumpkinStationary from "../img/pumpkin-stationery.jpeg";
import vintageBirds from "../img/vintage-bird-roses-stationary.jpeg";

class HomePageLetterEditor extends React.Component {

    constructor(props){
        super(props);
        this.state = {
            previewText: "",
            stationary: flowOutlineStationery,
            font: "Snell Roundhand, cursive"
        }

        this.stationaryArray = [flowOutlineStationery, pumpkinStationary, vintageBirds];
        this.fontFamiliesArray = ["Luminari, fantasy", "Snell Roundhand, cursive", "Chalkduster, fantasy", "fantasy", "URW Chancery L, cursive"];
        this.updatePreviewText = this.updatePreviewText.bind(this);
        this.updateStationary = this.updateStationary.bind(this);
        this.updateFontFamily = this.updateFontFamily.bind(this);
    }

    render() {
        let stationarySelection = [];
        for (let i in this.stationaryArray){
            let stationaryClass = "stationary-selection-item";
            let key = "stationary-" + i;
            let stationary = this.stationaryArray[i];
            if (this.state.stationary === stationary) {
                stationaryClass = "stationary-selection-item-selected";
            }
            stationarySelection.push(
                <div key={key} className={stationaryClass} onClick={this.updateStationary.bind(this, stationary)}>
                    <img src={stationary} className="stationary-select-img" alt="stationary-select"></img>
                </div>
            )
        }

        let fontFamilySelection = [];
        for (let i in this.fontFamiliesArray){
            let fontClass = "font-selection-item";
            let key = "font-" + i;
            let fontFamily = this.fontFamiliesArray[i];
            if (this.state.font === fontFamily) {
                fontClass = "font-selection-item-selected";
            }
            fontFamilySelection.push(
                <div key={key} className={fontClass} onClick={this.updateFontFamily.bind(this, fontFamily)}>
                    <div style={{ fontFamily: `${fontFamily}` }}>
                        {fontFamily}
                    </div>
                </div>
            )
        }
        return (<div className="home-page-letter-editor">
                    <div className="editor-container">
                        <textarea id="homePageTextArea" className="editor-text-area" onKeyUp={this.updatePreviewText} placeholder="Start typing your letter now!">

                        </textarea>
                    </div>
                    <div className="preview-container">
                        <div className="preview-background-image" style={{ backgroundImage: `url(${this.state.stationary})` }}>
                            <div className="letter-preview-content" style={{ fontFamily: `${this.state.font}` }}>
                                {this.state.previewText}
                            </div>
                        </div>
                        <div className="stationary-selection-window">
                            {stationarySelection}
                        </div>
                        <div className="font-family-selection-window">
                            {fontFamilySelection}
                        </div>
                    </div>
                </div>);
    }

    updatePreviewText(event){
        let keyPress = event.key;
        let textArea = document.getElementById('homePageTextArea');
        if (textArea) {
            let newText = textArea.value;
            if (keyPress === "Enter") {
                newText = newText + "\n";
            }
            this.setState({
                previewText: newText
            });
        }
    }

    updateStationary(stationary, event){
        this.setState({
            stationary: stationary
        });
    }

    updateFontFamily(fontFamily, event){
        this.setState({
            font: fontFamily
        });
    }
  }

export default HomePageLetterEditor;
