import React from 'react';
import './../styles/ShareDocumentComponent.css';
import './../App.css';

import {userContext} from './../userContext';

class ShareDocumentComponent extends React.Component {
    constructor(props){
        super(props);
    }

    componentDidMount() {
    }

    componentDidUpdate() {
    }

    render() {
        return (
            <userContext.Consumer>
                {({user, logoutUser, loginUser}) => {
                    return (
                        <div className="share-document-component">
                            Hello Share Document Component
                        </div>
                    );
                }}
            </userContext.Consumer>
        );
    }
}
ShareDocumentComponent.contextType = userContext;
export default ShareDocumentComponent;