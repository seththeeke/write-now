import React from 'react';
import './../styles/LetterDisplayView.css';
import './../App.css';
import LetterListItem from '../components/LetterListItem';

class LetterDisplayView extends React.Component {

    constructor(props){
        super(props);
    }

    render() {
        let letterObjects = [];
        for (let i in this.props.letters) {
            let letter = this.props.letters[i];
            letterObjects.push(
                <LetterListItem letter={letter}></LetterListItem>
            )
        }
        return (<div className="letter-display-view-container">
                    <div className="letter-view-header">
                        Letter View Header
                    </div>
                    {letterObjects}
                </div>);
    }
}

export default LetterDisplayView;
