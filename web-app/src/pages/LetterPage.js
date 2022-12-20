import React from 'react';
import './../styles/LettersPage.css';
import './../App.css';
import AppHeader from './../components/AppHeader';
import LetterDisplayView from '../components/LetterDisplayView';
import VerticalMenu from '../components/VerticalMenu';
import CreateNewFolderIcon from '@mui/icons-material/CreateNewFolder';
import Tooltip from '@mui/material/Tooltip';

import {userContext} from './../userContext';

var CREATED_DATE = "CREATED_DATE";
var TITLE = "TITLE";
var SENT_DATE = "SENT_DATE";

class LetterPage extends React.Component {
    constructor(props) {
        super(props);
        this.state = {
            letters: [],
            sortByProperty: CREATED_DATE
        }

        this.loadLetters = this.loadLetters.bind(this);
        this.loadMyDrafts = this.loadMyDrafts.bind(this);
        this.loadMyLetters = this.loadMyLetters.bind(this);
        this.loadLettersReceived = this.loadLettersReceived.bind(this);
        this.sortByCreatedDate = this.sortByCreatedDate.bind(this);
        this.sortByTitle = this.sortByTitle.bind(this);
        this.sortBySentDate = this.sortBySentDate.bind(this);
    }

    componentDidMount() {
        this.loadMyLetters();
        // if (this.context.user.idToken) {
        //     this.context.documentsService.getAllDocuments().then(function(response){
        //         console.log(response);
        //     });
        // }
    }

    componentDidUpdate() {
        if (this.context.documentsService) {
            this.context.documentsService.getAllDocuments().then(function(response){
                console.log(response);
            }, function(error){
                console.log(error);
            });
        }
    }

    loadLetters(searchCriteria) {
        // make network call to fetch letters
        
        console.log("Calling get letters with search criteria: " + searchCriteria);
        this.setState({
            letters: [
                {
                    "id": "12345",
                    "userId": "1",
                    "title": "Christmas 2022",
                    "createdDate": 1670807502,
                    "body": "Hello, my love",
                    "font-family": "Luminari",
                    "stationaryId": "6543",
                    "type": "DOCUMENT",
                    "sentDate": 1670807532
                },
                {
                    "id": "6287",
                    "userId": "1",
                    "title": "My Folder",
                    "createdDate": 1670807512,
                    "body": "Hello, my love",
                    "font-family": "Luminari",
                    "stationaryId": "6543",
                    "type": "FOLDER",
                    "sentDate": 0
                },
                {
                    "id": "123456",
                    "userId": "1",
                    "title": "My name",
                    "createdDate": 1670807602,
                    "body": "Hello, my love",
                    "font-family": "Luminari",
                    "stationaryId": "6543",
                    "type": "DOCUMENT",
                    "parentId": "6287",
                    "sentDate": 0
                },
                {
                    "id": "123457",
                    "userId": "1",
                    "title": "My name",
                    "createdDate": 1670807102,
                    "body": "Hello, my love",
                    "font-family": "Luminari",
                    "stationaryId": "6543",
                    "sentDate": 0
                },
                {
                    "id": "123458",
                    "userId": "1",
                    "title": "My name",
                    "createdDate": 1670806502,
                    "body": "Hello, my love",
                    "font-family": "Luminari",
                    "stationaryId": "6543",
                    "sentDate": 1670807502
                },
                {
                    "id": "123459",
                    "userId": "1",
                    "title": "My name",
                    "createdDate": 1670707502,
                    "body": "Hello, my love",
                    "font-family": "Luminari",
                    "stationaryId": "6543",
                    "sentDate": 0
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

    sortByCreatedDate() {
        if (this.state.sortByProperty !== CREATED_DATE) {
            let letters = this.state.letters.sort(function(a, b){
                return a.createdDate - b.createdDate;
            });
            this.setSelectedSort(CREATED_DATE);
            this.setState({
                letters: letters,
                sortByProperty: CREATED_DATE
            });
        }
    }

    sortByTitle() {
        if (this.state.sortByProperty !== TITLE) {
            let letters = this.state.letters.sort(function(a, b){
                if (a.title < b.title) {
                    return -1;
                }
                if (a.title > b.title) {
                    return 1;
                }
                return 0;
            });
            this.setSelectedSort(TITLE);
            this.setState({
                letters: letters,
                sortByProperty: TITLE
            });
        }
    }

    sortBySentDate() {
        if (this.state.sortByProperty !== SENT_DATE) {
            let letters = this.state.letters.sort(function(a, b){
                return a.sentDate - b.sentDate;
            });
            this.setSelectedSort(SENT_DATE);
            this.setState({
                letters: letters,
                sortByProperty: SENT_DATE
            });
        }
    }

    setSelectedSort(sort) {
        if (sort === CREATED_DATE) {
            document.getElementById("createdDateSortBy").classList.add("sort-selected");
            document.getElementById("titleSortBy").classList.remove("sort-selected");
            document.getElementById("sentDateSortBy").classList.remove("sort-selected");
        } else if (sort === TITLE) {
            document.getElementById("createdDateSortBy").classList.remove("sort-selected");
            document.getElementById("titleSortBy").classList.add("sort-selected");
            document.getElementById("sentDateSortBy").classList.remove("sort-selected");
        } else if (sort === SENT_DATE) {
            document.getElementById("createdDateSortBy").classList.remove("sort-selected");
            document.getElementById("titleSortBy").classList.remove("sort-selected");
            document.getElementById("sentDateSortBy").classList.add("sort-selected");
        }
    }

    render() {
        return (
            <div className="letters-page-container">
                <AppHeader></AppHeader>
                <div className="letter-view-container">
                    <VerticalMenu></VerticalMenu>
                    <div className="view-container">
                        <div className="letter-view-header">
                            <div>
                                <div className="sort-by-text sort-by-header">Sort By: </div>
                                <div id="createdDateSortBy" className="sort-by-text sort-by-option sort-selected" onClick={this.sortByCreatedDate}>Created Date</div>
                                <div id="titleSortBy" className="sort-by-text sort-by-option" onClick={this.sortByTitle}>Title</div>
                                <div id="sentDateSortBy" className="sort-by-text sort-by-option" onClick={this.sortBySentDate}>Sent Date</div>
                            </div>
                            <div className="horizontal-menu-icon-button">
                                <div>
                                    <Tooltip title="Create New Folder">
                                        <CreateNewFolderIcon style={{ fill: '#041A2D' }} sx={{ fontSize: 30 }}/>
                                    </Tooltip>
                                </div>
                            </div>
                        </div>
                        <LetterDisplayView letters={this.state.letters}></LetterDisplayView>
                    </div>
                </div>
            </div>
        )
    }
}
LetterPage.contextType = userContext;
export default LetterPage;