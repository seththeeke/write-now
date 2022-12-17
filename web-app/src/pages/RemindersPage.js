import React from 'react';
import './../styles/RemindersPage.css';
import './../App.css';
import AppHeader from './../components/AppHeader';

class RemindersPage extends React.Component {
    render() {
        return (
            <div>
                <AppHeader></AppHeader>
                <div>
                    This is the reminders page
                </div>
            </div>
        )
    }
}

export default RemindersPage;
