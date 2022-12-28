import React from 'react';
import './../styles/SingleLetterViewPage.css';
import './../App.css';
import appLogo from "../img/WriteNow-logos.jpeg";
import Tooltip from '@mui/material/Tooltip';
import ErrorIcon from '@mui/icons-material/Error';

import pumpkinStationary from "../img/pumpkin-stationery.jpeg";
import SingleLetterView from '../components/SingleLetterVIew';

class PublicSingleLetterViewPage extends React.Component {
    constructor(props) {
        super(props);
        this.state = {
            letter: [],
            stationary: pumpkinStationary,
            fontFamily: "Luminari"
        };
        
        this.loadLetter = this.loadLetter.bind(this);
    }

    componentDidMount() {
        let letterId = window.location.pathname.split("/")[2];
        this.loadLetter(letterId);
    }

    loadLetter(letterId) {
        this.props.publicDocumentsService.getLetterById(letterId).then(
            function(response){
                this.setState({
                    letter: [response.data.response]
                });
            }.bind(this),
            function(error){
                console.log(error);
            }.bind(this));
    }

    render() {
        return (
            <div>
                <div className="app-header">
                    <div className="app-logo-container">
                        <img src={appLogo} className="app-logo" alt="app-logo"></img>
                    </div>
                </div>
                <div className="public-view-container">
                    <SingleLetterView letter={this.state.letter}></SingleLetterView>
                </div>
            </div>
        )
    }
}
export default PublicSingleLetterViewPage;