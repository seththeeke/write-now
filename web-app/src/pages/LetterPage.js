import React from 'react';
import './../styles/LettersPage.css';
import './../App.css';
import AppHeader from './../components/AppHeader';
import LetterDisplayView from '../components/LetterDisplayView';

import {userContext} from './../userContext';

class LetterPage extends React.Component {
    constructor(props) {
        super(props);
        this.state = {
            letters: []
        }

        this.loadLetters = this.loadLetters.bind(this);
        this.loadMyDrafts = this.loadMyDrafts.bind(this);
        this.loadMyLetters = this.loadMyLetters.bind(this);
        this.loadLettersReceived = this.loadLettersReceived.bind(this);
    }

    loadLetters(searchCriteria) {
        // make network call to fetch letters
        console.log("Calling get letters with search criteria: " + searchCriteria);
        this.setState({
            letters: [
                {
                    "id": "12345",
                    "userId": "1",
                    "subject": "My Subject",
                    "createdDate": 1670807502,
                    "body": "Hello, my love",
                    "font-family": "Luminari",
                    "stationaryId": "6543"
                },
                {
                    "id": "12345",
                    "userId": "1",
                    "subject": "My Subject",
                    "createdDate": 1670807502,
                    "body": "Hello, my love",
                    "font-family": "Luminari",
                    "stationaryId": "6543"
                },
                {
                    "id": "12345",
                    "userId": "1",
                    "subject": "My Subject",
                    "createdDate": 1670807502,
                    "body": "Hello, my love",
                    "font-family": "Luminari",
                    "stationaryId": "6543"
                },
                {
                    "id": "12345",
                    "userId": "1",
                    "subject": "My Subject",
                    "createdDate": 1670807502,
                    "body": "Hello, my love",
                    "font-family": "Luminari",
                    "stationaryId": "6543"
                },
                {
                    "id": "12345",
                    "userId": "1",
                    "subject": "My Subject",
                    "createdDate": 1670807502,
                    "body": "Hello, my love",
                    "font-family": "Luminari",
                    "stationaryId": "6543"
                },
                {
                    "id": "12345",
                    "userId": "1",
                    "subject": "My Subject",
                    "createdDate": 1670807502,
                    "body": "Hello, my love",
                    "font-family": "Luminari",
                    "stationaryId": "6543"
                },
                {
                    "id": "12345",
                    "userId": "1",
                    "subject": "My Subject",
                    "createdDate": 1670807502,
                    "body": "Hello, my love",
                    "font-family": "Luminari",
                    "stationaryId": "6543"
                },
                {
                    "id": "12345",
                    "userId": "1",
                    "subject": "My Subject",
                    "createdDate": 1670807502,
                    "body": "Hello, my love",
                    "font-family": "Luminari",
                    "stationaryId": "6543"
                },
                {
                    "id": "12345",
                    "userId": "1",
                    "subject": "My Subject",
                    "createdDate": 1670807502,
                    "body": "Hello, my love",
                    "font-family": "Luminari",
                    "stationaryId": "6543"
                },
                {
                    "id": "12345",
                    "userId": "1",
                    "subject": "My Subject",
                    "createdDate": 1670807502,
                    "body": "Hello, my love",
                    "font-family": "Luminari",
                    "stationaryId": "6543"
                },
                {
                    "id": "12345",
                    "userId": "1",
                    "subject": "My Subject",
                    "createdDate": 1670807502,
                    "body": "Hello, my love",
                    "font-family": "Luminari",
                    "stationaryId": "6543"
                },
                {
                    "id": "12345",
                    "userId": "1",
                    "subject": "My Subject",
                    "createdDate": 1670807502,
                    "body": "Hello, my love",
                    "font-family": "Luminari",
                    "stationaryId": "6543"
                },
                {
                    "id": "12345",
                    "userId": "1",
                    "subject": "My Subject",
                    "createdDate": 1670807502,
                    "body": "Hello, my love",
                    "font-family": "Luminari",
                    "stationaryId": "6543"
                },
                {
                    "id": "12345",
                    "userId": "1",
                    "subject": "My Subject",
                    "createdDate": 1670807502,
                    "body": "Hello, my love",
                    "font-family": "Luminari",
                    "stationaryId": "6543"
                },
                {
                    "id": "12345",
                    "userId": "1",
                    "subject": "My Subject",
                    "createdDate": 1670807502,
                    "body": "Hello, my love",
                    "font-family": "Luminari",
                    "stationaryId": "6543"
                },
                {
                    "id": "12345",
                    "userId": "1",
                    "subject": "My Subject",
                    "createdDate": 1670807502,
                    "body": "Hello, my love",
                    "font-family": "Luminari",
                    "stationaryId": "6543"
                },
                {
                    "id": "12345",
                    "userId": "1",
                    "subject": "My Subject",
                    "createdDate": 1670807502,
                    "body": "Hello, my love",
                    "font-family": "Luminari",
                    "stationaryId": "6543"
                },
                {
                    "id": "12345",
                    "userId": "1",
                    "subject": "My Subject",
                    "createdDate": 1670807502,
                    "body": "Hello, my love",
                    "font-family": "Luminari",
                    "stationaryId": "6543"
                }
            ]
        });
    }

    loadMyLetters() {
        this.loadLetters({
            userId: 123,
            unlocked: true
        });
    }

    loadMyDrafts() {
        this.loadLetters({
            userId: 123,
            unlocked: false
        });
    }

    loadLettersReceived() {
        this.loadLetters({
            userId: 123,
            receiver: 123,
            unlocked: true
        });
    }

    render() {
        return (
            <div>
                <AppHeader></AppHeader>
                <div className="letter-view-container">
                    <div className="letters-page-side-toolbar">
                        <aside>
                            <div className="toolbar-menu-item selected" onClick={this.loadMyLetters}>My Letters</div>
                            <div className="toolbar-menu-item" onClick={this.loadMyDrafts}>My Drafts</div>
                            <div className="toolbar-menu-item" onClick={this.loadLettersReceived}>Letters I've Received</div>
                        </aside>
                    </div>
                    <LetterDisplayView letters={this.state.letters}></LetterDisplayView>
                </div>
            </div>
        )
    }
}
LetterPage.contextType = userContext;
export default LetterPage;