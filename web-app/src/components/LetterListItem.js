import React from 'react';
import './../styles/LetterListItem.css';
import './../App.css';
import { Link } from "react-router-dom";

class LetterListItem extends React.Component {
    render() {
        if (this.props.letter.type === "FOLDER") {
            return (
                <div className="letter-list-item-container folder">
                    <div className="list-item-title folder-title">{this.props.letter.title}</div>
                </div>);
        }
        // let truncatedBody = this.props.letter.body.substring(0, 20);
        let documentId = this.props.letter.id;
        let linkPath = "/edit/" + documentId;
        return (
            <Link to={linkPath}>
                <div className="letter-list-item-container document">
                    <div className="list-item-title document-title">{this.props.letter.title}</div>
                    {/* <div>{truncatedBody}</div> */}
                </div>
            </Link>
        );
    }
}

export default LetterListItem;
