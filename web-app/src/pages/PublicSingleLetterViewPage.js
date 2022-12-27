import React from 'react';
import './../styles/SingleLetterViewPage.css';
import './../App.css';
import appLogo from "../img/WriteNow-logos.jpeg";
import Tooltip from '@mui/material/Tooltip';
import ErrorIcon from '@mui/icons-material/Error';

import pumpkinStationary from "../img/pumpkin-stationery.jpeg";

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
                console.log(response);
                this.setState({
                    letter: [response.data.response]
                });
            }.bind(this),
            function(error){
                console.log(error);
            }.bind(this));
    }

    render() {
        let letter = this.state.letter.length > 0 ? this.state.letter[0] : undefined;
        if (!letter) {
            // handle someone trying to access a letter that does not exist
            // also need to handle trying to access a letter that they are not authorized to view publicly
            return (
                <div>
                    <div className="app-header">
                        <div className="app-logo-container">
                            <img src={appLogo} className="app-logo" alt="app-logo"></img>
                        </div>
                    </div>
                    <div className="empty-letters-page-container error-loading">
                        <div>Letter not found :/</div>
                        <div className="empty-letters-page-icon">
                            <Tooltip title="Error">
                                <ErrorIcon sx={{ fontSize: 30 }}/>
                            </Tooltip>
                        </div>
                    </div>
                </div>
            )
        }
        return (
            <div>
                <div className="app-header">
                    <div className="app-logo-container">
                        <img src={appLogo} className="app-logo" alt="app-logo"></img>
                    </div>
                </div>
                <div className="letter-container">
                    <div className="letter-view" style={{ backgroundImage: `url(${this.state.stationary})` }}>
                        <div className="letter-content" style={{ fontFamily: `${letter.fontFamily}` }}>
                            <div>
                                {letter.body}
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        )
    }
}
export default PublicSingleLetterViewPage;