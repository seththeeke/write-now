## Setup

### Infrastructure

There is a single infrasturcture package that utilizes the AWS Cloud Development Kit(CDK). Instructions to build and deploy are simple.

```
$ cd infra
$ npm install
$ npm run build
$ cdk deploy
```

### Backend

The backend service is composed of primarily of nodejs Lambda functions that are either invoked synchronously or asynchronously. Testing and developing against the backend is done exclusively through the AWS console currently and has no unit or integration tests.

### Frontend

The frontend website is a simple ReactJS website. You can develop against it doing the following.

```
$ cd web-app
$ npm install
$ npm start
```

## Deploy
All of the services use the aws cloud development kit except for the web-app

To deploy the backend:
```
$ cd $BASE_DIR/infra
$ npm run build
$ cdk deploy --profile write-now
```

The webapp cloudformation template has parameters for the domain related information that can be configured as needed.

To deploy the webapp:
```
cd $BASE_DIR/web-app
sam build
sam deploy
npm run-script build
aws s3 sync build/ s3://writenow.social --acl public-read --profile write-now
```

Note: You must have appropriate access and secret keys setup on your machine for the AWS account