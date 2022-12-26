import React from 'react';
import './../styles/LetterDisplayView.css';
import './../App.css';
import LetterListItem from '../components/LetterListItem';

class LetterDisplayView extends React.Component {
    render() {
        let isReadOnly = this.props.isReadOnly ? true : false;
        let letterObjects = [];
        for (let i in this.props.letters) {
            let letter = this.props.letters[i];
            let key = "letter-list-item-" + letter.id;
            letterObjects.push(
                <LetterListItem key={key} isReadOnly={isReadOnly} letter={letter} refreshListView={this.props.refreshListView}></LetterListItem>
            )
        }
        return (<div className="letter-display-view-container">
                    {letterObjects}
                </div>);
    }
}

export default LetterDisplayView;
