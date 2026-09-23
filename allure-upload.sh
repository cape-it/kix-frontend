STAGE=`echo ${1/_/-}`
ALLURE_PROJECT_ID="${STAGE,,}-frontend";
echo $ALLURE_PROJECT_ID;
SERVER_URL="http://allure.devel.cape-it.de:5050/allure-docker-service/send-results?project_id=$ALLURE_PROJECT_ID&force_project_creation=true"
MAX_CHUNK_SIZE=50;

FILES_TO_SEND=$(find ./allure-results -type f)
if [ -z "$FILES_TO_SEND" ]; then
    exit 1
fi

CURRENT_CHUNK_SIZE=0;
FILES=""
for FILE in $FILES_TO_SEND; do
    FILES+="-F files[]=@$FILE ";
    CURRENT_CHUNK_SIZE=$((CURRENT_CHUNK_SIZE+1))

    if [ $CURRENT_CHUNK_SIZE == $MAX_CHUNK_SIZE ]; then        
        # double quoting $FILES breaks the upload
        # shellcheck disable=SC2086
        curl --noproxy "*" -X POST "$SERVER_URL" -H "Content-Type: multipart/form-data" $FILES -ik

        FILES="";
        CURRENT_CHUNK_SIZE=0;
    fi    

done

curl --noproxy "*" -X POST "$SERVER_URL" -H "Content-Type: multipart/form-data" $FILES -ik