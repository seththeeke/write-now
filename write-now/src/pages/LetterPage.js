import React from 'react';
import './../styles/LettersPage.css';
import './../App.css';
import AppHeader from './../components/AppHeader';

class LetterPage extends React.Component {
    render() {
        return (
            <div>
                <AppHeader></AppHeader>
                <div>
                    this is the letter page
                </div>
            </div>
        )
    }
}

export default LetterPage;