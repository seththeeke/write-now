import React from 'react';
import {userContext} from './userContext';
import './App.css';
import AppHeader from './components/AppHeader';
import HomePageLetterEditor from './components/HomePageLetterEditor';
import HowItWorksSection from './components/HowItWorksSection';
import AppFooter from './components/AppFooter';
import StationaryCarousel from './components/StationaryCarousel';
import { Amplify, Auth } from 'aws-amplify';
import awsconfig from './aws-exports';

Amplify.configure(awsconfig);

class App extends React.Component {
  constructor(props) {
    super(props);
    this.state = {
      user: ""
    };

    this.logout = this.logout.bind(this);
    this.login = this.login.bind(this);
  }

  async logout() {
    try {
      await Auth.signOut();
      this.setState({
        user: ""
      });
    } catch (error) {
      console.log('error signing out: ', error);
    }
  }

  async login() {
    let email = document.getElementById("emailInput").value;
    let nameReplace = email.replace(/@.*$/,"");
    let username = nameReplace!==email ? nameReplace : null;
    let password = document.getElementById("passwordInput").value;
    try {
        const user = await Auth.signIn(username, password);
        this.setState({
          user: user.signInUserSession.accessToken.jwtToken
        });
    } catch (error) {
        console.log('error signing in', error);
    }
  }

  render() {
    const contextValue = {
      user: this.state.user,
      logoutUser: this.logout,
      loginUser: this.login
    }

    return (
      <userContext.Provider value={contextValue}>
        <div className="App">
          <AppHeader></AppHeader>
          <HomePageLetterEditor></HomePageLetterEditor>
          <HowItWorksSection></HowItWorksSection>
          <StationaryCarousel></StationaryCarousel>
          <AppFooter></AppFooter>
        </div>
      </userContext.Provider>
    );
  }

}

export default App;
