import React from 'react';
import './../styles/LetterEditorPage.css';
import './../App.css';
import AppHeader from './../components/AppHeader';
import VerticalMenu from '../components/VerticalMenu';

class LetterEditorPage extends React.Component {
    render() {
        return (
            <div>
                <AppHeader></AppHeader>
                <div className="letter-view-container">
                    <VerticalMenu></VerticalMenu>
                    This is the letter editor page
                </div>
            </div>
        )
    }
}

export default LetterEditorPage;
