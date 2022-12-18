import React from 'react';
import './../styles/VerticalMenu.css';
import './../App.css';
import { Link } from "react-router-dom";
import EmailIcon from '@mui/icons-material/Email';
import NotificationsActiveIcon from '@mui/icons-material/NotificationsActive';
import StorefrontIcon from '@mui/icons-material/Storefront';

import {userContext} from './../userContext';

class VerticalMenu extends React.Component {
    constructor(props){
        super(props);
        this.state = {
        }
    }

    componentDidMount() {
        // console.log(this.context);
    }

    componentDidUpdate(props) {
        // console.log(this.context);
    }

    render() {
        return (
            <userContext.Consumer>
                {({user, logoutUser}) => {
                    return (
                        <div className="vertical-app-menu-container">
                            <div className="vertical-menu-icon-menu-button">
                                <Link to="/profile/letters">
                                    <div>
                                        <EmailIcon sx={{ fontSize: 30 }}/>
                                    </div>
                                </Link>
                            </div>
                            <div className="vertical-menu-icon-menu-button">
                                <Link to="/profile/reminders">
                                    <div>
                                        <NotificationsActiveIcon sx={{ fontSize: 30 }}/>
                                    </div>
                                </Link>
                            </div>
                            <div className="vertical-menu-icon-menu-button">
                                <Link to="/profile/store">
                                    <div>
                                        <StorefrontIcon sx={{ fontSize: 30 }}/>
                                    </div>
                                </Link>
                            </div>
                        </div>
                    );
                }}
            </userContext.Consumer>
        );
    }
}
VerticalMenu.contextType = userContext;
export default VerticalMenu;