// This project uses amplify to perform basic authentication but no authorization currently with the following configuration.
// https://docs.amplify.aws/lib/auth/manageusers/q/platform/js/#account-recovery-verification

const awsmobile = {
    "aws_project_region": "us-east-1",
    "aws_cognito_region": "us-east-1",
    "aws_user_pools_id": "us-east-1_EPB1LcOrg",
    "aws_user_pools_web_client_id": "8hh5scboctlp0b6ou85pjkj7g",
    "oauth": {},
    API: {
        endpoints: [
            {
                name: "ExerciseInstanceService",
                endpoint: "https://exercise-instance-api-prod.myworkoutjournals.com"
            },
            {
                name: "WorkoutInstanceService",
                endpoint: "https://workout-instance-api-prod.myworkoutjournals.com"
            },
            {
                name: "ExerciseDefinitionService",
                endpoint: "https://exercise-definition-api-prod.myworkoutjournals.com"
            },
            {
                name: "WorkoutDefinitionService",
                endpoint: "https://workout-definition-api-prod.myworkoutjournals.com"
            },
            {
                name: "ProductStatisticsService",
                endpoint: "https://product-statistics-api-prod.myworkoutjournals.com"
            }
        ]
    }
};

export default awsmobile;