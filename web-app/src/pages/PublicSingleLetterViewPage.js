import React from 'react';
import './../styles/SingleLetterViewPage.css';
import './../App.css';
import appLogo from "../img/WriteNow-logos.jpeg";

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
        // need a public method integration with new path to get letter without authentication
        this.props.publicDocumentsService.getLetterById(letterId).then(
            function(response){
                console.log(response.data.response[0]);
                this.setState({
                    letter: [response.data.response[0]]
                });
            }.bind(this),
            function(error){
                console.log(error);
            }.bind(this));
    }

    render() {
        let letter = this.state.letter.length > 0 ? this.state.letter[0] : undefined;
        console.log(this.state);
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
                    Letter Not Found or Not Authorized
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