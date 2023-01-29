import React from 'react';
import './../styles/ScheduledUpdatesBody.css';
import './../App.css';
import CircularProgress from '@mui/material/CircularProgress';

import {userContext} from './../userContext';

class ScheduledUpdatesBody extends React.Component {

    constructor(props){
        super(props);
        this.state = {
            isLoading: true,
        }
    }

    componentDidMount() {
        if (this.context.scheduledUpdatesService) {
            this.scheduledUpdatesService = this.context.scheduledUpdatesService;
            this.loadScheduledUpdates();
        }
    }

    loadScheduledUpdates() {
        this.scheduledUpdatesService.getScheduledUpdates().then(function(response) {
            console.log(response);
            this.setState({
                isLoading: false
            });
        }.bind(this),
        function(error) {
            console.log(error);
            this.setState({
                isLoading: false
            });
        }.bind(this));
    }

    render() {
        return (
            <div className="scheduled-updates-body-container">
                <div>
                    Hello World Again
                </div>
            </div>
        );
    }
}
ScheduledUpdatesBody.contextType = userContext;
export default ScheduledUpdatesBody;