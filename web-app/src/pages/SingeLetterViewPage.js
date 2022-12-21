import React from 'react';
import './../styles/SingleLetterViewPage.css';
import './../App.css';
import appLogo from "../img/WriteNow-logos.jpeg";

import pumpkinStationary from "../img/pumpkin-stationery.jpeg";

import {userContext} from './../userContext';

class SingleLetterViewPage extends React.Component {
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
        this.context.documentsService.getDocumentById(letterId).then(
            function(response){
                console.log(response);
                let letter = {
                    "id": letterId,
                    "accountId": "1",
                    "receiverAccountId": "12345",
                    "title": "Christmas 2022",
                    "createdDate": 1670807502,
                    "body": "Dear Lexie, Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat. Duis aute irure dolor in reprehenderit in voluptate velit esse cillum dolore eu fugiat nulla pariatur. Excepteur sint occaecat cupidatat non proident, sunt in culpa qui officia deserunt mollit anim id est laborum.",
                    "fontFamily": "Luminari",
                    "stationaryId": "6543",
                    "type": "DOCUMENT",
                    "sentDate": 1670807532,
                    "authorization": "PUBLIC",
                    "lastModifiedDate": 1670807532
                }
                this.setState({
                    letter: [letter]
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
SingleLetterViewPage.contextType = userContext;
export default SingleLetterViewPage;
