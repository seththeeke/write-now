import React from 'react';
import './../styles/DeleteDocumentComponent.css';
import './../App.css';

import {userContext} from './../userContext';

class DeleteDocumentComponent extends React.Component {
    constructor(props){
        super(props);

        this.deleteLetter = this.deleteLetter.bind(this);
    }

    componentDidMount() {
        if (this.context.documentsService) {
            this.documentsService = this.context.documentsService;
        }
    }

    componentDidUpdate() {
    }

    deleteLetter() {
        this.documentsService.deleteLetter(this.props.letterId).then(
            function(response){
                console.log(response);
            }.bind(this),
            function(error){
                console.log(error);
            }.bind(this)
        );
    }

    render() {
        return (
            <div className="delete-document-component">
                <div className="modal-component-title">
                    Delete Letter?
                </div>
                <div className="delete-body-text">
                    Are you sure you want to delete letter <span className="delete-letter-title">{this.props.title}</span>. You will not be able to undo this action. Anyone who has received this letter will not longer be able to access it.
                </div>
                <div className="modal-button-container">
                    <div className="primary-button-container horizontal-button">
                        <button className="primary-button delete-button" onClick={this.deleteLetter}>Delete</button>
                    </div>
                    <div className="primary-button-container horizontal-button">
                        <button className="primary-button" onClick={this.props.closeComponent}>Cancel</button>
                    </div>
                </div>
            </div>
        );
    }
}
DeleteDocumentComponent.contextType = userContext;
export default DeleteDocumentComponent;