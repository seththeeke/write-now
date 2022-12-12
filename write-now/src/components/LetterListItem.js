import React from 'react';
import './../styles/LetterListItem.css';
import './../App.css';

class LetterListItem extends React.Component {

    constructor(props){
        super(props);
    }

    render() {
        return (<div className="letter-display-view-container">
                    <div className="letter-container">
                        This is a letter
                    </div>
                    <div>{this.props.letter.subject}</div>
                </div>);
    }
}

export default LetterListItem;
