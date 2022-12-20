import React from 'react';
import './../styles/LetterListItem.css';
import './../App.css';
import { Link } from "react-router-dom";
import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';

class LetterListItem extends React.Component {
    constructor(props) {
        super(props);
        this.state = {
            showIcons: false
        }

        this.showIcons = this.showIcons.bind(this);
        this.hideIcons = this.hideIcons.bind(this);
    }

    showIcons(){
        this.setState({showIcons: true});
    }

    hideIcons(){
        this.setState({showIcons: false});
    }

    openDeleteModal(){
        console.log("Open Delete Modal");
    }

    render() {
        if (this.props.letter.type === "FOLDER") {
            return (
                <div className="letter-list-item-container folder">
                    <div className="list-item-title folder-title">{this.props.letter.title}</div>
                </div>);
        }
        let truncatedBody = this.props.letter.body.substring(0, 100);
        let documentId = this.props.letter.id;
        let linkPath = "/edit/" + documentId;
        return (
            <div className="letter-list-item-container document" onMouseEnter={this.showIcons} onMouseLeave={this.hideIcons}>
                <Link to={linkPath}>
                    <div className="list-item-title document-title">
                        {this.props.letter.title}
                        <div className="truncated-body-text">{truncatedBody}</div>
                    </div>
                </Link>
                <div className="letter-list-item-icon-container" hidden={!this.state.showIcons}>
                    <Link to={linkPath}>
                        <div className="list-item-icon">
                            <EditIcon />
                        </div>
                    </Link>
                    <div className="list-item-icon" onClick={this.openDeleteModal}>
                        <DeleteIcon />
                    </div>
                </div>
            </div>
        );
    }
}

export default LetterListItem;
