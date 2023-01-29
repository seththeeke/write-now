import React from 'react';
import './../styles/ShareLetterDate.css';
import './../App.css';
import DatePicker from "react-datepicker";

import "react-datepicker/dist/react-datepicker.css";

class ShareLetterDate extends React.Component {
    constructor(props) {
        super(props);
        this.state = {
            date: new Date()
        }

        this.validateAndNext = this.validateAndNext.bind(this);
    }

    validateAndNext() {
        // Don't let them choose a date in the past
        if (this.state.date){
            this.props.setDate(this.state.date);
        }
    }

    saveDate(event, context) {
        this.setState({
            date: event
        });
    }

    render() {
        return (
            <div className="share-menu-section">
                <div className="share-menu-section-header">
                    Select When You Want To Send It
                </div>
                <div className="share-date-container">
                    <div className="date-text">If you choose a date in the future, then your receiver will have access to your letter on the day you choose automatically.</div>
                    <DatePicker selected={this.state.date} onChange={this.saveDate.bind(this)} />
                </div>
                <div className="primary-button-wrapper center-button">
                    <button className="primary-button" onClick={this.validateAndNext}>Next</button>
                </div>
            </div>
        )
    }
}

export default ShareLetterDate;
