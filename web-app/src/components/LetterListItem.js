import React from 'react';
import './../styles/LetterListItem.css';
import './../App.css';

class LetterListItem extends React.Component {
    render() {
        if (this.props.letter.type === "FOLDER") {
            return (
                <div className="letter-list-item-container folder">
                    <div className="list-item-title folder-title">{this.props.letter.title}</div>
                </div>);
        }
        return (
            <div className="letter-list-item-container document">
                <div className="list-item-title document-title">{this.props.letter.title}</div>
            </div>);
    }
}

export default LetterListItem;
